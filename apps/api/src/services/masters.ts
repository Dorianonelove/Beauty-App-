import { randomBytes } from 'node:crypto';
import {
	type blockBody,
	type MasterDay,
	type MasterSettingsBody,
	MIN_PHOTOS,
	type MyMaster,
	needsDocuments,
	type ServiceBody,
	type WorkingInterval,
} from '@beauty/contract';
import type { z } from 'zod';
import type { Context } from '../context';
import type { Tx } from '../db';
import type { CityRow, MasterRow, UserRow } from '../db/types';
import { subtract, workingIntervals } from '../domain/slots';
import { atMinute, atTime, minuteOf, minuteToTime, toLocalDate, toLocalTime } from '../domain/time';
import { AppError } from '../errors';
import { loadBusy, loadHours } from './availability';
import { ACTIVE_STATUSES, lockCalendar, masterRows, toMasterBookings } from './bookings';
import { toService } from './catalog';
import { cityNames } from './cities';
import { countPhotos } from './works';

const TRANSLIT: Record<string, string> = {
	а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k',
	л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts',
	ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}; // prettier-ignore

export function makeSlug(name: string): string {
	const latin = [...name.toLowerCase()].map((c) => TRANSLIT[c] ?? c).join('');
	const base = latin
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 40);
	return `${base || 'master'}-${randomBytes(3).toString('hex')}`;
}

export async function findOwnMaster(ctx: Context, user: UserRow): Promise<MasterRow> {
	const master = await ctx.db
		.selectFrom('masters')
		.selectAll()
		.where('user_id', '=', user.id)
		.executeTakeFirst();
	if (!master) throw new AppError('not_found', 'No master profile yet');
	return master;
}

const cityOf = (ctx: Context, master: MasterRow) =>
	ctx.db.selectFrom('cities').selectAll().where('id', '=', master.city_id).executeTakeFirstOrThrow();

export async function getMyMaster(ctx: Context, user: UserRow): Promise<MyMaster> {
	const master = await findOwnMaster(ctx, user);
	const services = await ctx.db
		.selectFrom('services')
		.selectAll()
		.where('master_id', '=', master.id)
		.where('archived_at', 'is', null)
		.orderBy('created_at')
		.execute();
	const hours = (await loadHours(ctx.db, [master.id])).get(master.id)!;
	const photoCount = await countPhotos(ctx.db, master.id);
	const documents = await ctx.db
		.selectFrom('master_documents')
		.select('kind')
		.where('master_id', '=', master.id)
		.execute();
	const city = await cityOf(ctx, master);
	return {
		photoCount,
		id: master.id,
		slug: master.slug,
		status: master.status,
		name: master.name,
		cityId: master.city_id,
		cityName: city.name,
		cityNames: cityNames(city.geoname_id),
		currency: city.currency,
		about: master.about,
		phone: master.contact_phone,
		languages: master.languages,
		hotDiscount: master.hot_discount,
		documents: { status: master.documents_status, uploaded: documents.map((d) => d.kind) },
		address: master.address,
		location: master.lat !== null && master.lng !== null ? { lat: master.lat, lng: master.lng } : null,
		kidsAllowed: master.kids_allowed,
		parking: master.parking,
		sterileTools: master.sterile_tools,
		manualConfirmation: master.manual_confirmation,
		services: services.map(toService),
		schedule: hours
			.sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute)
			.map((h) => ({
				weekday: h.weekday,
				start: minuteToTime(h.startMinute),
				end: minuteToTime(h.endMinute),
			})),
	};
}

/**
 * A move is refused while visits are booked: they were agreed for the old place. Prices in another
 * currency mean nothing, so those services are removed, and in another country the documents are
 * checked again.
 */
async function moveMaster(tx: Tx, now: Date, master: MasterRow, to: CityRow) {
	const upcoming = await tx
		.selectFrom('bookings')
		.select('id')
		.where('master_id', '=', master.id)
		.where('status', 'in', ACTIVE_STATUSES)
		.where('ends_at', '>', now)
		.executeTakeFirst();
	if (upcoming) throw new AppError('upcoming_bookings');
	const from = await tx
		.selectFrom('cities')
		.selectAll()
		.where('id', '=', master.city_id)
		.executeTakeFirstOrThrow();
	if (from.currency !== to.currency) {
		await tx
			.updateTable('services')
			.set({ archived_at: now })
			.where('master_id', '=', master.id)
			.where('archived_at', 'is', null)
			.execute();
	}
	if (from.country_code !== to.country_code && master.documents_status === 'verified') {
		await tx
			.updateTable('masters')
			.set({ documents_status: 'review' })
			.where('id', '=', master.id)
			.execute();
	}
}

export async function saveMasterSettings(ctx: Context, user: UserRow, input: MasterSettingsBody) {
	const city = await ctx.db
		.selectFrom('cities')
		.selectAll()
		.where('id', '=', input.cityId)
		.executeTakeFirst();
	if (!city) throw new AppError('validation', 'Unknown city');
	const values = {
		name: input.name,
		about: input.about,
		contact_phone: input.phone,
		languages: input.languages,
		hot_discount: input.hotDiscount,
		address: input.address,
		lat: input.location?.lat ?? null,
		lng: input.location?.lng ?? null,
		kids_allowed: input.kidsAllowed,
		parking: input.parking,
		sterile_tools: input.sterileTools,
		manual_confirmation: input.manualConfirmation,
		city_id: city.id,
	};
	await ctx.db.transaction().execute(async (tx) => {
		const found = await tx
			.selectFrom('masters')
			.select('id')
			.where('user_id', '=', user.id)
			.executeTakeFirst();
		if (found) {
			const master = await lockCalendar(tx, found.id);
			if (master.city_id !== city.id) await moveMaster(tx, ctx.now(), master, city);
		}
		await tx
			.insertInto('masters')
			.values({ ...values, user_id: user.id, slug: makeSlug(input.name) })
			.onConflict((oc) => oc.column('user_id').doUpdateSet(values))
			.execute();
	});
	return getMyMaster(ctx, user);
}

export async function submitForReview(ctx: Context, user: UserRow) {
	const mine = await getMyMaster(ctx, user);
	if (mine.services.length === 0 || mine.schedule.length === 0 || mine.photoCount < MIN_PHOTOS) {
		throw new AppError('profile_incomplete');
	}
	const { status } = mine.documents;
	if (
		mine.services.some((s) => needsDocuments(s.category)) &&
		(status === 'none' || status === 'rejected')
	) {
		throw new AppError('documents_required');
	}
	const { numUpdatedRows } = await ctx.db
		.updateTable('masters')
		.set({ status: 'review' })
		.where('id', '=', mine.id)
		.where('status', 'in', ['draft', 'rejected'])
		.executeTakeFirst();
	if (numUpdatedRows === 0n) throw new AppError('wrong_status');
	return getMyMaster(ctx, user);
}

export async function addService(ctx: Context, user: UserRow, input: ServiceBody) {
	const master = await findOwnMaster(ctx, user);
	const { currency } = await cityOf(ctx, master);
	await ctx.db
		.insertInto('services')
		.values({
			master_id: master.id,
			category: input.category,
			title: input.title,
			price_minor: input.priceMinor,
			duration_min: input.durationMin,
			currency,
		})
		.execute();
	return getMyMaster(ctx, user);
}

export async function updateService(ctx: Context, user: UserRow, id: string, input: ServiceBody) {
	const master = await findOwnMaster(ctx, user);
	const { numUpdatedRows } = await ctx.db
		.updateTable('services')
		.set({
			category: input.category,
			title: input.title,
			price_minor: input.priceMinor,
			duration_min: input.durationMin,
		})
		.where('id', '=', id)
		.where('master_id', '=', master.id)
		.where('archived_at', 'is', null)
		.executeTakeFirst();
	if (numUpdatedRows === 0n) throw new AppError('not_found');
	return getMyMaster(ctx, user);
}

export async function archiveService(ctx: Context, user: UserRow, id: string) {
	const master = await findOwnMaster(ctx, user);
	await ctx.db
		.updateTable('services')
		.set({ archived_at: ctx.now() })
		.where('id', '=', id)
		.where('master_id', '=', master.id)
		.where('archived_at', 'is', null)
		.execute();
	return getMyMaster(ctx, user);
}

export async function saveSchedule(ctx: Context, user: UserRow, intervals: WorkingInterval[]) {
	const { id } = await findOwnMaster(ctx, user);
	await ctx.db.transaction().execute(async (tx) => {
		await lockCalendar(tx, id);
		await tx.deleteFrom('working_hours').where('master_id', '=', id).execute();
		if (intervals.length > 0) {
			await tx
				.insertInto('working_hours')
				.values(
					intervals.map((i) => ({
						master_id: id,
						weekday: i.weekday,
						start_minute: minuteOf(i.start),
						end_minute: minuteOf(i.end),
					})),
				)
				.execute();
		}
	});
	return getMyMaster(ctx, user);
}

export async function addBlock(ctx: Context, user: UserRow, input: z.infer<typeof blockBody>) {
	const master = await findOwnMaster(ctx, user);
	const { timezone } = await cityOf(ctx, master);
	const startsAt = atTime(input.date, input.start, timezone);
	const endsAt = atTime(input.date, input.end, timezone);
	await ctx.db.transaction().execute(async (tx) => {
		await lockCalendar(tx, master.id);
		const busy = await tx
			.selectFrom('bookings')
			.select('id')
			.where('master_id', '=', master.id)
			.where('status', 'in', ACTIVE_STATUSES)
			.where('starts_at', '<', endsAt)
			.where('ends_at', '>', startsAt)
			.executeTakeFirst();
		if (busy) throw new AppError('time_occupied');
		await tx
			.insertInto('time_blocks')
			.values({ master_id: master.id, starts_at: startsAt, ends_at: endsAt })
			.execute();
	});
}

export async function removeBlock(ctx: Context, user: UserRow, id: string) {
	const master = await findOwnMaster(ctx, user);
	await ctx.db.deleteFrom('time_blocks').where('id', '=', id).where('master_id', '=', master.id).execute();
}

export async function startOfGuestBooking(ctx: Context, master: MasterRow, date: string, time: string) {
	return atTime(date, time, (await cityOf(ctx, master)).timezone);
}

export async function getMasterDay(ctx: Context, user: UserRow, requested?: string): Promise<MasterDay> {
	const master = await findOwnMaster(ctx, user);
	const { timezone: zone, currency } = await cityOf(ctx, master);
	const now = ctx.now();
	const today = toLocalDate(now, zone);
	const date = requested ?? today;
	const day = { start: atMinute(date, 0, zone), end: atMinute(date, 1440, zone) };

	const [rows, blocks, hours, busy] = await Promise.all([
		masterRows(ctx.db, master.id)
			.where('b.starts_at', '>=', day.start)
			.where('b.starts_at', '<', day.end)
			.where('b.status', 'not in', ['cancelled_by_client', 'cancelled_by_master'])
			.orderBy('b.starts_at')
			.execute(),
		ctx.db
			.selectFrom('time_blocks')
			.selectAll()
			.where('master_id', '=', master.id)
			.where('starts_at', '<', day.end)
			.where('ends_at', '>', day.start)
			.orderBy('starts_at')
			.execute(),
		loadHours(ctx.db, [master.id]),
		loadBusy(ctx.db, [master.id], day, { now }),
	]);
	const working = workingIntervals(date, hours.get(master.id)!, zone);
	const passed = { start: day.start, end: new Date(Math.ceil(+now / 60_000) * 60_000) };
	const taken = busy.get(master.id)!;
	const free = subtract(working, now > day.start ? [...taken, passed] : taken);
	return {
		today,
		now: toLocalTime(now, zone),
		date,
		isWorkingDay: working.length > 0,
		earnedMinor: rows.filter((r) => r.status !== 'no_show').reduce((sum, r) => sum + r.price_minor, 0),
		currency,
		bookings: await toMasterBookings(ctx.db, rows, now),
		blocks: blocks.map((b) => ({
			id: b.id,
			date,
			start: toLocalTime(b.starts_at, zone),
			end: toLocalTime(b.ends_at, zone),
		})),
		free: free.map((f) => ({ start: toLocalTime(f.start, zone), end: toLocalTime(f.end, zone) })),
	};
}

export async function listPending(ctx: Context, user: UserRow) {
	const master = await findOwnMaster(ctx, user);
	const now = ctx.now();
	const rows = await masterRows(ctx.db, master.id)
		.where('b.status', '=', 'pending')
		.where('b.confirm_by', '>', now)
		.orderBy('b.confirm_by')
		.execute();
	return { items: await toMasterBookings(ctx.db, rows, now) };
}
