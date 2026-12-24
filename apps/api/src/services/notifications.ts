import type { LanguageCode } from '@beauty/contract';
import type { Context } from '../context';
import type { Db, Tx } from '../db';
import { DAY, HOUR, toLocalDate } from '../domain/time';
import type { PushMessage } from '../push';
import texts from '../push-texts.json';
import { getAvailability } from './availability';
import { publishedMasters } from './catalog';
import { getSettings } from './settings';

export type NotificationKind = keyof (typeof texts)['en'];

export interface NotificationParams {
	url: string;
	/** Who it is about. */
	name: string;
	/** The visit or the free time, shown in the time zone of the place. */
	at?: string;
	zone?: string;
}

interface Notice {
	userId: string;
	kind: NotificationKind;
	params: NotificationParams;
	/** A notice with the same key is queued only once. */
	dedupeKey?: string;
}

export async function queueNotice(db: Db, now: Date, notice: Notice): Promise<void> {
	await db
		.insertInto('notifications')
		.values({
			user_id: notice.userId,
			kind: notice.kind,
			params: JSON.stringify(notice.params),
			dedupe_key: notice.dedupeKey ?? null,
			created_at: now,
		})
		.onConflict((oc) => oc.column('dedupe_key').doNothing())
		.execute();
}

const bookingParties = (db: Db) =>
	db
		.selectFrom('bookings as b')
		.innerJoin('masters as m', 'm.id', 'b.master_id')
		.leftJoin('users as u', 'u.id', 'b.client_id')
		.select([
			'b.id',
			'b.status',
			'b.starts_at',
			'b.timezone',
			'b.client_id',
			'b.guest_name',
			'u.name as client_name',
			'm.user_id as master_user_id',
			'm.name as master_name',
		]);

/** Tells the other side of a booking what has just happened to it. */
export async function noticeBookingEvent(
	tx: Tx,
	now: Date,
	event: { bookingId: string; actorId: string | null; kind: string },
): Promise<void> {
	const { kind, actorId } = event;
	if (!['created', 'confirmed', 'cancelled', 'rescheduled', 'expired'].includes(kind)) return;
	const booking = await bookingParties(tx).where('b.id', '=', event.bookingId).executeTakeFirstOrThrow();
	const toMaster = actorId !== null && actorId !== booking.master_user_id;
	const userId = toMaster ? booking.master_user_id : booking.client_id;
	// A guest has no account, and nobody is told about their own action.
	if (!userId || userId === actorId) return;
	const asked = toMaster && booking.status === 'pending';
	const title: NotificationKind =
		kind === 'created'
			? asked
				? 'new_request'
				: 'new_booking'
			: kind === 'rescheduled' && asked
				? 'new_request'
				: (kind as NotificationKind);
	await queueNotice(tx, now, {
		userId,
		kind: title,
		params: {
			url: toMaster ? '/cabinet' : '/bookings',
			name: (toMaster ? (booking.guest_name ?? booking.client_name) : booking.master_name) ?? '',
			at: booking.starts_at.toISOString(),
			zone: booking.timezone,
		},
	});
}

/** Clients are reminded a day and two hours ahead. */
const REMIND_HOURS = [24, 2];

export async function queueReminders(ctx: Context): Promise<void> {
	const now = ctx.now();
	for (const hours of REMIND_HOURS) {
		// Only visits that are crossing the mark now: one booked later than that needs no reminder.
		const due = await bookingParties(ctx.db)
			.where('b.status', '=', 'confirmed')
			.where('b.client_id', 'is not', null)
			.where('b.starts_at', '>', new Date(+now + (hours - 1) * HOUR))
			.where('b.starts_at', '<=', new Date(+now + hours * HOUR))
			.execute();
		for (const b of due) {
			await queueNotice(ctx.db, now, {
				userId: b.client_id!,
				kind: 'reminder',
				params: {
					url: '/bookings',
					name: b.master_name,
					at: b.starts_at.toISOString(),
					zone: b.timezone,
				},
				dedupeKey: `reminder:${b.id}:${hours}:${b.starts_at.toISOString()}`,
			});
		}
	}
}

/** Tells a waiting client once when time appears, and again if it was taken and freed anew. */
export async function checkWaitlist(ctx: Context): Promise<void> {
	const now = ctx.now();
	const { rules } = await getSettings(ctx.db);
	const rows = await publishedMasters(ctx.db)
		.innerJoin('waitlist as w', 'w.master_id', 'masters.id')
		.select(['w.user_id', 'w.date', 'w.duration_min', 'w.notified_at'])
		.where('w.date', '>=', toLocalDate(new Date(+now - DAY), 'UTC'))
		.orderBy('w.checked_at', (order) => order.asc().nullsFirst())
		.limit(100)
		.execute();
	for (const r of rows) {
		const { days } = await getAvailability(ctx.db, {
			masterId: r.id,
			durationMin: r.duration_min,
			zone: r.timezone,
			rules,
			now,
			viewerId: r.user_id,
		});
		const slot = days.find((d) => d.date === r.date)?.slots[0];
		if (slot && !r.notified_at) {
			await queueNotice(ctx.db, now, {
				userId: r.user_id,
				kind: 'slot_free',
				params: { url: `/master/${r.id}`, name: r.name, at: slot.startsAt, zone: r.timezone },
			});
		}
		await ctx.db
			.updateTable('waitlist')
			.set({ checked_at: now, notified_at: slot ? (r.notified_at ?? now) : null })
			.where('user_id', '=', r.user_id)
			.where('master_id', '=', r.id)
			.where('date', '=', r.date)
			.execute();
	}
}

function bodyOf({ name, at, zone }: NotificationParams, locale: string): string {
	const when =
		at && zone
			? new Intl.DateTimeFormat(locale, {
					timeZone: zone,
					day: 'numeric',
					month: 'long',
					hour: '2-digit',
					minute: '2-digit',
				}).format(new Date(at))
			: '';
	return [name, when].filter(Boolean).join(' · ');
}

const titleOf = (language: LanguageCode, kind: NotificationKind) =>
	(texts as Record<string, Record<NotificationKind, string>>)[language]?.[kind] ?? texts.en[kind];

/**
 * Sends what is queued. A notice is marked before it goes out: after a failure it is better
 * missing than repeated, and everything in it is also visible in the app.
 */
export async function deliverNotices(ctx: Context): Promise<void> {
	const now = ctx.now();
	const queued = await ctx.db
		.updateTable('notifications')
		.set({ sent_at: now })
		.where('id', 'in', (eb) =>
			eb
				.selectFrom('notifications')
				.select('id')
				.where('sent_at', 'is', null)
				.where('created_at', '>', new Date(+now - HOUR))
				.orderBy('created_at')
				.limit(100)
				.forUpdate()
				.skipLocked(),
		)
		.returning(['user_id', 'kind', 'params'])
		.execute();
	if (queued.length === 0) return;
	const devices = await ctx.db
		.selectFrom('push_tokens as p')
		.innerJoin('sessions as s', 's.token_hash', 'p.session_hash')
		.innerJoin('users as u', 'u.id', 's.user_id')
		.select(['p.token', 'p.language', 'p.locale', 's.user_id'])
		.where(
			's.user_id',
			'in',
			queued.map((n) => n.user_id),
		)
		.where('s.expires_at', '>', now)
		.where('u.blocked_at', 'is', null)
		.execute();
	const messages: PushMessage[] = queued.flatMap((n) =>
		devices
			.filter((d) => d.user_id === n.user_id)
			.map((d) => ({
				to: d.token,
				title: titleOf(d.language, n.kind),
				body: bodyOf(n.params, d.locale),
				data: { url: n.params.url },
			})),
	);
	if (messages.length === 0) return;
	const dead = await ctx.push.send(messages);
	if (dead.length) await ctx.db.deleteFrom('push_tokens').where('token', 'in', dead).execute();
}
