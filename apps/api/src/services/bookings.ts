import {
  type ClientBooking,
  discounted,
  type MasterBooking,
  type OfferedSlot,
  type Reliability,
  type ReviewBody,
  type Rules,
  type VisitOutcome,
} from '@beauty/contract';
import { type SelectQueryBuilder, sql } from 'kysely';
import type { Context } from '../context';
import type { Db, Tx } from '../db';
import type { BookingRow, Database, MasterRow, ServiceRow, UserRow } from '../db/types';
import { DAY, HOUR, toLocalDate, toLocalTime, toSlot } from '../domain/time';
import { AppError, isOverlapViolation } from '../errors';
import { getAvailability } from './availability';
import { documentsInOrder, findPublished } from './catalog';
import { reliabilityByUser } from './reliability';
import { getSettings } from './settings';

export const ACTIVE_STATUSES = ['pending', 'confirmed'] as const;
const isActive = (b: { status: BookingRow['status'] }) => b.status === 'pending' || b.status === 'confirmed';

/* ---------- Shared building blocks ---------- */

/**
 * Every change to a master's calendar takes this lock first, so changes to one calendar run one
 * after another and different masters never wait for each other.
 */
export async function lockCalendar(tx: Tx, masterId: string): Promise<MasterRow> {
  const master = await tx
    .selectFrom('masters')
    .selectAll()
    .where('id', '=', masterId)
    .forNoKeyUpdate()
    .executeTakeFirst();
  if (!master) throw new AppError('not_found');
  return master;
}

type EventKind = Database['booking_events']['kind'];

export async function logEvent(
  tx: Tx,
  now: Date,
  event: { bookingId: string; actorId: string | null; kind: EventKind; details?: object },
): Promise<void> {
  await tx
    .insertInto('booking_events')
    .values({
      booking_id: event.bookingId,
      actor_id: event.actorId,
      kind: event.kind,
      details: JSON.stringify(event.details ?? {}),
      created_at: now,
    })
    .execute();
}

/** Requests the master did not answer in time release their slot. */
export async function expirePending(tx: Tx, now: Date, masterId?: string): Promise<number> {
  let query = tx
    .updateTable('bookings')
    .set({ status: 'cancelled_by_master', expired: true, cancelled_at: now, confirm_by: null })
    .where('status', '=', 'pending')
    .where('confirm_by', '<=', now);
  if (masterId) query = query.where('master_id', '=', masterId);
  const rows = await query.returning('id').execute();
  for (const { id } of rows) await logEvent(tx, now, { bookingId: id, actorId: null, kind: 'expired' });
  return rows.length;
}

/** Turns the database's own overlap check into an answer the app understands. */
async function guardOverlap<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isOverlapViolation(error)) throw new AppError('slot_taken');
    throw error;
  }
}

/** Manual confirmation: answer within the configured hours, but never after the visit starts. */
function initialStatus(master: MasterRow, startsAt: Date, now: Date, rules: Rules) {
  if (!master.manual_confirmation) return { status: 'confirmed' as const, confirm_by: null };
  const deadline = Math.min(+now + rules.manualConfirmHours * HOUR, +startsAt);
  return { status: 'pending' as const, confirm_by: new Date(deadline) };
}

interface SlotRequest {
  masterId: string;
  startsAt: Date;
  durationMin: number;
  excludeBookingId?: string;
  viewerId?: string;
}

/** Fails unless the time is really free, and answers with the discount it carries. */
async function findOfferedSlot(tx: Tx, now: Date, rules: Rules, request: SlotRequest): Promise<OfferedSlot> {
  const { timezone: zone } = await tx
    .selectFrom('masters')
    .innerJoin('cities', 'cities.id', 'masters.city_id')
    .select('cities.timezone')
    .where('masters.id', '=', request.masterId)
    .executeTakeFirstOrThrow();
  const { days } = await getAvailability(tx, { ...request, zone, rules, now });
  const wanted = request.startsAt.toISOString();
  const found = days.flatMap((d) => d.slots).find((s) => s.startsAt === wanted);
  if (!found) throw new AppError('slot_taken');
  return found;
}

/** The chosen services in the order they were chosen. Archived and foreign ones do not count. */
async function findServices(db: Db, masterId: string, ids: string[]): Promise<ServiceRow[]> {
  const rows = await db
    .selectFrom('services')
    .selectAll()
    .where('id', 'in', ids)
    .where('master_id', '=', masterId)
    .where('archived_at', 'is', null)
    .execute();
  return ids.map((id) => {
    const service = rows.find((r) => r.id === id);
    if (!service) throw new AppError('not_found');
    return service;
  });
}

const totalMinutes = (services: { duration_min: number }[]) =>
  services.reduce((sum, s) => sum + s.duration_min, 0);
/** Each service is discounted on its own, so the total always matches the list on the screen. */
const totalPrice = (services: { price_minor: number }[], discountPercent: number) =>
  services.reduce((sum, s) => sum + discounted(s.price_minor, discountPercent), 0);

async function saveBookedServices(tx: Tx, bookingId: string, services: ServiceRow[]): Promise<void> {
  await tx
    .insertInto('booking_services')
    .values(
      services.map((s, position) => ({
        booking_id: bookingId,
        position,
        service_id: s.id,
        title: s.title,
        category: s.category,
        price_minor: s.price_minor,
        duration_min: s.duration_min,
      })),
    )
    .execute();
}

type BookedServices = Map<string, ClientBooking['services']>;
async function loadBookedServices(db: Db, bookingIds: string[]): Promise<BookedServices> {
  const result: BookedServices = new Map(bookingIds.map((id) => [id, []]));
  if (bookingIds.length === 0) return result;
  const rows = await db
    .selectFrom('booking_services')
    .selectAll()
    .where('booking_id', 'in', bookingIds)
    .orderBy('position')
    .execute();
  for (const r of rows) {
    result.get(r.booking_id)!.push({
      id: r.service_id,
      title: r.title,
      category: r.category,
      durationMin: r.duration_min,
      priceMinor: r.price_minor,
    });
  }
  return result;
}

/* ---------- Client ---------- */

const clientRows = (db: Db, clientId: string) =>
  db
    .selectFrom('bookings as b')
    .innerJoin('masters', 'masters.id', 'b.master_id')
    .innerJoin('users as owner', 'owner.id', 'masters.user_id')
    .innerJoin('cities as c', 'c.id', 'masters.city_id')
    .leftJoin('visit_marks as v', 'v.booking_id', 'b.id')
    .leftJoin('reviews as r', 'r.booking_id', 'b.id')
    .selectAll('b')
    .select([
      'c.timezone',
      'masters.name as master_name',
      'masters.address',
      'masters.contact_phone',
      sql<boolean>`(masters.status = 'published' and owner.blocked_at is null and ${documentsInOrder})`.as(
        'is_available',
      ),
      'v.outcome',
      'v.marked_at',
      'v.disputed_at',
      'r.id as review_id',
      'r.quality',
      'r.cleanliness',
      'r.punctuality',
      'r.price_matched',
      'r.body',
    ])
    .where('b.client_id', '=', clientId);

type RowOf<Q> = Q extends SelectQueryBuilder<infer _DB, infer _TB, infer O> ? O : never;
type ClientRow = RowOf<ReturnType<typeof clientRows>>;

const canReview = (b: ClientRow, now: Date, rules: Rules) =>
  (b.status === 'completed' || (b.status === 'confirmed' && b.ends_at <= now)) &&
  !b.review_id &&
  +now < +b.ends_at + rules.reviewDays * DAY;

const canDispute = (b: ClientRow, now: Date, rules: Rules) =>
  b.outcome === 'no_show' && !b.disputed_at && +now < +b.marked_at! + rules.disputeDays * DAY;

const isLateCancel = (b: BookingRow, now: Date, rules: Rules) =>
  +b.starts_at - +now < rules.lateCancelHours * HOUR;

function toClientBooking(
  b: ClientRow,
  services: ClientBooking['services'],
  now: Date,
  rules: Rules,
): ClientBooking {
  const upcoming = isActive(b) && b.ends_at > now;
  const changeable = isActive(b) && b.starts_at > now;
  return {
    ...toSlot(b.starts_at, b.timezone),
    id: b.id,
    status: b.status,
    endTime: toLocalTime(b.ends_at, b.timezone),
    services,
    durationMin: (+b.ends_at - +b.starts_at) / 60_000,
    priceMinor: b.price_minor,
    discountPercent: b.discount_percent,
    currency: b.currency,
    master: {
      id: b.master_id,
      name: b.master_name,
      address: b.address,
      phone: b.contact_phone,
      isAvailable: b.is_available,
    },
    isUpcoming: upcoming,
    expired: b.expired,
    cancelIsLate: changeable && isLateCancel(b, now, rules),
    outcome: b.outcome,
    disputed: b.disputed_at !== null,
    review: b.review_id
      ? {
          quality: b.quality!,
          cleanliness: b.cleanliness!,
          punctuality: b.punctuality!,
          priceMatched: b.price_matched,
          text: b.body!,
        }
      : null,
    can: {
      cancel: changeable,
      reschedule: changeable && b.is_available,
      review: canReview(b, now, rules),
      dispute: canDispute(b, now, rules),
    },
  };
}

export async function getClientBooking(ctx: Context, clientId: string, id: string): Promise<ClientBooking> {
  const { rules } = await getSettings(ctx.db);
  const row = await clientRows(ctx.db, clientId).where('b.id', '=', id).executeTakeFirst();
  if (!row) throw new AppError('not_found');
  const services = await loadBookedServices(ctx.db, [id]);
  return toClientBooking(row, services.get(id)!, ctx.now(), rules);
}

/** Upcoming bookings first, the nearest on top; then past ones, the latest on top. */
export async function listClientBookings(ctx: Context, clientId: string) {
  const now = ctx.now();
  const { rules } = await getSettings(ctx.db);
  const rows = await clientRows(ctx.db, clientId).orderBy('b.starts_at', 'desc').limit(200).execute();
  const services = await loadBookedServices(
    ctx.db,
    rows.map((r) => r.id),
  );
  const items = rows.map((r) => toClientBooking(r, services.get(r.id)!, now, rules));
  const upcoming = items.filter((b) => b.isUpcoming).reverse();
  return {
    today: toLocalDate(now, rows[0]?.timezone ?? 'UTC'),
    items: [...upcoming, ...items.filter((b) => !b.isUpcoming)],
  };
}

export async function createBooking(
  ctx: Context,
  client: UserRow,
  input: { serviceIds: string[]; startsAt: Date; idempotencyKey: string },
): Promise<ClientBooking> {
  if (!client.name) throw new AppError('profile_incomplete', 'Client name is required');
  const { db } = ctx;
  const first = await db
    .selectFrom('services')
    .select('master_id')
    .where('id', '=', input.serviceIds[0]!)
    .executeTakeFirst();
  if (!first) throw new AppError('not_found');

  const id = await guardOverlap(() =>
    db.transaction().execute(async (tx) => {
      const master = await lockCalendar(tx, first.master_id);
      // Read the clock only after the lock: a queued request may have waited.
      const now = ctx.now();
      const repeated = await tx
        .selectFrom('bookings')
        .select('id')
        .where('created_by', '=', client.id)
        .where('idempotency_key', '=', input.idempotencyKey)
        .executeTakeFirst();
      if (repeated) return repeated.id;

      // Holds off a parallel account deletion until this booking is visible to it.
      const account = await tx
        .selectFrom('users')
        .select('deleted_at')
        .where('id', '=', client.id)
        .forShare()
        .executeTakeFirstOrThrow();
      if (account.deleted_at) throw new AppError('unauthorized');
      await findPublished(tx, master.id);
      if (master.user_id === client.id) throw new AppError('own_service');
      const services = await findServices(tx, master.id, input.serviceIds);

      const { rules } = await getSettings(tx);
      await expirePending(tx, now, master.id);
      const durationMin = totalMinutes(services);
      const { discountPercent } = await findOfferedSlot(tx, now, rules, {
        masterId: master.id,
        startsAt: input.startsAt,
        durationMin,
        viewerId: client.id,
      });

      const { id } = await tx
        .insertInto('bookings')
        .values({
          master_id: master.id,
          client_id: client.id,
          ...initialStatus(master, input.startsAt, now, rules),
          starts_at: input.startsAt,
          ends_at: new Date(+input.startsAt + durationMin * 60_000),
          price_minor: totalPrice(services, discountPercent),
          discount_percent: discountPercent,
          currency: services[0]!.currency,
          created_by: client.id,
          idempotency_key: input.idempotencyKey,
          created_at: now,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      await saveBookedServices(tx, id, services);
      await logEvent(tx, now, { bookingId: id, actorId: client.id, kind: 'created' });
      return id;
    }),
  );
  return getClientBooking(ctx, client.id, id);
}

/**
 * Services and their prices stay as they were booked. The discount belongs to the time, so a client
 * who moves a visit gets the discount of the new time; a move by the master never raises the price.
 */
async function moveBooking(
  ctx: Context,
  actor: UserRow,
  bookingId: string,
  startsAt: Date,
  as: 'client' | 'master',
): Promise<void> {
  const found = await findForActor(ctx.db, actor, bookingId, as);
  await guardOverlap(() =>
    ctx.db.transaction().execute(async (tx) => {
      const master = await lockCalendar(tx, found.master_id);
      const now = ctx.now();
      await expirePending(tx, now, master.id);
      const booking = await tx
        .selectFrom('bookings')
        .selectAll()
        .where('id', '=', bookingId)
        .forUpdate()
        .executeTakeFirstOrThrow();
      if (!isActive(booking)) throw new AppError('wrong_status');
      if (booking.starts_at <= now) throw new AppError('too_late');

      const durationMs = +booking.ends_at - +booking.starts_at;
      const { rules } = await getSettings(tx);
      if (as === 'client') await findPublished(tx, master.id);
      const slot = await findOfferedSlot(tx, now, rules, {
        masterId: master.id,
        startsAt,
        durationMin: durationMs / 60_000,
        excludeBookingId: bookingId,
        ...(as === 'client' ? { viewerId: actor.id } : {}),
      });
      const discountPercent = as === 'client' ? slot.discountPercent : booking.discount_percent;
      const services = await tx
        .selectFrom('booking_services')
        .select('price_minor')
        .where('booking_id', '=', bookingId)
        .execute();
      await tx
        .updateTable('bookings')
        .set({
          starts_at: startsAt,
          ends_at: new Date(+startsAt + durationMs),
          discount_percent: discountPercent,
          price_minor: totalPrice(services, discountPercent),
          ...(as === 'client'
            ? initialStatus(master, startsAt, now, rules)
            : { status: 'confirmed' as const, confirm_by: null }),
        })
        .where('id', '=', bookingId)
        .execute();
      await logEvent(tx, now, {
        bookingId,
        actorId: actor.id,
        kind: 'rescheduled',
        details: { from: booking.starts_at, to: startsAt },
      });
    }),
  );
}

/** Someone else's booking looks exactly like a missing one. */
async function findForActor(db: Db, actor: UserRow, bookingId: string, as: 'client' | 'master') {
  const row = await db
    .selectFrom('bookings')
    .innerJoin('masters', 'masters.id', 'bookings.master_id')
    .select(['bookings.id', 'bookings.master_id'])
    .where('bookings.id', '=', bookingId)
    .where(as === 'client' ? 'bookings.client_id' : 'masters.user_id', '=', actor.id)
    .executeTakeFirst();
  if (!row) throw new AppError('not_found');
  return row;
}

async function changeBooking(
  ctx: Context,
  actor: UserRow,
  bookingId: string,
  as: 'client' | 'master',
  change: (tx: Tx, booking: BookingRow, now: Date, rules: Rules) => Promise<void>,
): Promise<void> {
  await findForActor(ctx.db, actor, bookingId, as);
  await ctx.db.transaction().execute(async (tx) => {
    const booking = await tx
      .selectFrom('bookings')
      .selectAll()
      .where('id', '=', bookingId)
      .forUpdate()
      .executeTakeFirstOrThrow();
    const { rules } = await getSettings(tx);
    await change(tx, booking, ctx.now(), rules);
  });
}

async function cancelBooking(ctx: Context, actor: UserRow, bookingId: string, as: 'client' | 'master') {
  await changeBooking(ctx, actor, bookingId, as, async (tx, booking, now, rules) => {
    if (!isActive(booking)) throw new AppError('wrong_status');
    if (booking.starts_at <= now) throw new AppError('too_late');
    const late = as === 'client' && isLateCancel(booking, now, rules);
    await tx
      .updateTable('bookings')
      .set({
        status: as === 'client' ? 'cancelled_by_client' : 'cancelled_by_master',
        cancelled_at: now,
        confirm_by: null,
        late_cancel: late,
      })
      .where('id', '=', bookingId)
      .execute();
    await logEvent(tx, now, { bookingId, actorId: actor.id, kind: 'cancelled', details: { late } });
  });
}

export async function rescheduleAsClient(ctx: Context, client: UserRow, id: string, startsAt: Date) {
  await moveBooking(ctx, client, id, startsAt, 'client');
  return getClientBooking(ctx, client.id, id);
}

export async function cancelAsClient(ctx: Context, client: UserRow, id: string) {
  await cancelBooking(ctx, client, id, 'client');
  return getClientBooking(ctx, client.id, id);
}

export async function createReview(ctx: Context, client: UserRow, id: string, input: ReviewBody) {
  await changeBooking(ctx, client, id, 'client', async (tx, booking, now, rules) => {
    const row = await clientRows(tx, client.id).where('b.id', '=', id).executeTakeFirstOrThrow();
    if (row.review_id) throw new AppError('review_exists');
    if (!canReview(row, now, rules)) {
      throw new AppError(
        row.status === 'completed' || row.status === 'confirmed' ? 'too_late' : 'wrong_status',
      );
    }
    await tx
      .insertInto('reviews')
      .values({
        booking_id: id,
        master_id: booking.master_id,
        author_id: client.id,
        quality: input.quality,
        cleanliness: input.cleanliness,
        punctuality: input.punctuality,
        price_matched: input.priceMatched,
        body: input.text,
        created_at: now,
      })
      .execute();
  });
  return getClientBooking(ctx, client.id, id);
}

export async function disputeNoShow(ctx: Context, client: UserRow, id: string, text: string) {
  await changeBooking(ctx, client, id, 'client', async (tx, _booking, now, rules) => {
    const row = await clientRows(tx, client.id).where('b.id', '=', id).executeTakeFirstOrThrow();
    if (row.outcome !== 'no_show' || row.disputed_at) throw new AppError('wrong_status');
    if (!canDispute(row, now, rules)) throw new AppError('too_late');
    await tx
      .updateTable('visit_marks')
      .set({ disputed_at: now, dispute_text: text })
      .where('booking_id', '=', id)
      .execute();
    await logEvent(tx, now, { bookingId: id, actorId: client.id, kind: 'disputed' });
  });
  return getClientBooking(ctx, client.id, id);
}

/** Free time for a service, or for moving one of the user's own bookings. */
export async function clientAvailability(
  ctx: Context,
  ref: string,
  query: { serviceIds?: string[] | undefined; rescheduleBookingId?: string | undefined },
  user: UserRow | undefined,
) {
  const master = await findPublished(ctx.db, ref);
  const { rules } = await getSettings(ctx.db);
  const base = { masterId: master.id, zone: master.timezone, rules, now: ctx.now(), viewerId: user?.id };
  if (query.rescheduleBookingId) {
    if (!user) throw new AppError('unauthorized');
    const booking = await getClientBooking(ctx, user.id, query.rescheduleBookingId);
    if (booking.master.id !== master.id) throw new AppError('not_found');
    return getAvailability(ctx.db, {
      ...base,
      durationMin: booking.durationMin,
      excludeBookingId: booking.id,
    });
  }
  if (!query.serviceIds?.length) throw new AppError('validation', 'serviceIds are required');
  const services = await findServices(ctx.db, master.id, query.serviceIds);
  return getAvailability(ctx.db, { ...base, durationMin: totalMinutes(services) });
}

/* ---------- Master ---------- */

export const masterRows = (db: Db, masterId: string) =>
  db
    .selectFrom('bookings as b')
    .innerJoin('masters as m', 'm.id', 'b.master_id')
    .innerJoin('cities as c', 'c.id', 'm.city_id')
    .leftJoin('users as u', 'u.id', 'b.client_id')
    .leftJoin('visit_marks as v', 'v.booking_id', 'b.id')
    .selectAll('b')
    .select(['c.timezone', 'u.name as client_name', 'v.outcome', 'v.disputed_at'])
    .where('b.master_id', '=', masterId);

type MasterRowView = RowOf<ReturnType<typeof masterRows>>;

export async function toMasterBookings(db: Db, rows: MasterRowView[], now: Date): Promise<MasterBooking[]> {
  const clientIds = [...new Set(rows.flatMap((r) => r.client_id ?? []))];
  const [reliability, services]: [Map<string, Reliability>, BookedServices] = await Promise.all([
    reliabilityByUser(db, clientIds),
    loadBookedServices(
      db,
      rows.map((r) => r.id),
    ),
  ]);
  return rows.map((b) => ({
    ...toSlot(b.starts_at, b.timezone),
    id: b.id,
    status: b.status,
    endTime: toLocalTime(b.ends_at, b.timezone),
    services: services.get(b.id)!,
    durationMin: (+b.ends_at - +b.starts_at) / 60_000,
    priceMinor: b.price_minor,
    discountPercent: b.discount_percent,
    currency: b.currency,
    client: {
      id: b.client_id,
      name: b.guest_name ?? b.client_name ?? '',
      guestPhone: b.guest_phone,
      reliability: b.client_id ? reliability.get(b.client_id)! : null,
    },
    outcome: b.outcome,
    disputed: b.disputed_at !== null,
    can: {
      confirm: b.status === 'pending' && b.confirm_by! > now,
      cancel: isActive(b) && b.starts_at > now,
      reschedule: isActive(b) && b.starts_at > now,
      mark: b.status === 'confirmed' && b.starts_at <= now,
    },
  }));
}

export async function getMasterBooking(ctx: Context, masterId: string, id: string): Promise<MasterBooking> {
  const row = await masterRows(ctx.db, masterId).where('b.id', '=', id).executeTakeFirst();
  if (!row) throw new AppError('not_found');
  return (await toMasterBookings(ctx.db, [row], ctx.now()))[0]!;
}

/** Free time for moving a client's booking from the master's side. */
export async function masterRescheduleOptions(ctx: Context, master: MasterRow, id: string) {
  const booking = await getMasterBooking(ctx, master.id, id);
  const { rules } = await getSettings(ctx.db);
  const { timezone: zone } = await ctx.db
    .selectFrom('cities')
    .select('timezone')
    .where('id', '=', master.city_id)
    .executeTakeFirstOrThrow();
  return getAvailability(ctx.db, {
    masterId: master.id,
    durationMin: booking.durationMin,
    excludeBookingId: id,
    zone,
    rules,
    now: ctx.now(),
  });
}

export async function rescheduleAsMaster(
  ctx: Context,
  user: UserRow,
  masterId: string,
  id: string,
  startsAt: Date,
) {
  await moveBooking(ctx, user, id, startsAt, 'master');
  return getMasterBooking(ctx, masterId, id);
}

export async function cancelAsMaster(ctx: Context, user: UserRow, masterId: string, id: string) {
  await cancelBooking(ctx, user, id, 'master');
  return getMasterBooking(ctx, masterId, id);
}

export async function confirmBooking(ctx: Context, user: UserRow, masterId: string, id: string) {
  await changeBooking(ctx, user, id, 'master', async (tx, booking, now) => {
    if (booking.status !== 'pending') throw new AppError('wrong_status');
    if (booking.confirm_by! <= now) throw new AppError('too_late');
    await tx
      .updateTable('bookings')
      .set({ status: 'confirmed', confirm_by: null })
      .where('id', '=', id)
      .execute();
    await logEvent(tx, now, { bookingId: id, actorId: user.id, kind: 'confirmed' });
  });
  return getMasterBooking(ctx, masterId, id);
}

const STATUS_AFTER: Record<VisitOutcome, BookingRow['status']> = {
  on_time: 'completed',
  late: 'completed',
  no_show: 'no_show',
  cancelled_early: 'cancelled_by_client',
};

export async function markVisit(
  ctx: Context,
  user: UserRow,
  masterId: string,
  id: string,
  outcome: VisitOutcome,
) {
  await changeBooking(ctx, user, id, 'master', async (tx, booking, now) => {
    if (booking.status !== 'confirmed') throw new AppError('wrong_status');
    if (booking.starts_at > now) throw new AppError('too_late', 'The visit has not started yet');
    const status = STATUS_AFTER[outcome];
    const reviewed = await tx
      .selectFrom('reviews')
      .select('id')
      .where('booking_id', '=', id)
      .executeTakeFirst();
    // A bad review must not be answered with a made-up no-show.
    if (reviewed && status !== 'completed') throw new AppError('review_exists');
    await tx
      .updateTable('bookings')
      .set({ status, cancelled_at: outcome === 'cancelled_early' ? now : null })
      .where('id', '=', id)
      .execute();
    await tx
      .insertInto('visit_marks')
      .values({ booking_id: id, outcome, marked_by: user.id, marked_at: now })
      .execute();
    await logEvent(tx, now, { bookingId: id, actorId: user.id, kind: 'marked', details: { outcome } });
  });
  return getMasterBooking(ctx, masterId, id);
}

/**
 * A client who called. The master may squeeze them in outside working hours, but never over
 * another booking.
 */
export async function createGuestBooking(
  ctx: Context,
  user: UserRow,
  masterId: string,
  input: {
    serviceIds: string[];
    startsAt: Date;
    guestName: string;
    guestPhone: string | null;
    idempotencyKey: string;
  },
) {
  const id = await guardOverlap(() =>
    ctx.db.transaction().execute(async (tx) => {
      await lockCalendar(tx, masterId);
      const now = ctx.now();
      const repeated = await tx
        .selectFrom('bookings')
        .select('id')
        .where('created_by', '=', user.id)
        .where('idempotency_key', '=', input.idempotencyKey)
        .executeTakeFirst();
      if (repeated) return repeated.id;

      await expirePending(tx, now, masterId);
      if (input.startsAt <= now) throw new AppError('too_late');
      const services = await findServices(tx, masterId, input.serviceIds);
      const { id } = await tx
        .insertInto('bookings')
        .values({
          master_id: masterId,
          guest_name: input.guestName,
          guest_phone: input.guestPhone,
          status: 'confirmed',
          starts_at: input.startsAt,
          ends_at: new Date(+input.startsAt + totalMinutes(services) * 60_000),
          price_minor: totalPrice(services, 0),
          currency: services[0]!.currency,
          created_by: user.id,
          idempotency_key: input.idempotencyKey,
          created_at: now,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      await saveBookedServices(tx, id, services);
      await logEvent(tx, now, { bookingId: id, actorId: user.id, kind: 'created' });
      return id;
    }),
  );
  return getMasterBooking(ctx, masterId, id);
}

/** One public answer per review; it cannot be changed later. */
export async function replyToReview(ctx: Context, masterId: string, reviewId: string, text: string) {
  const { numUpdatedRows } = await ctx.db
    .updateTable('reviews')
    .set({ reply: text })
    .where('id', '=', reviewId)
    .where('master_id', '=', masterId)
    .where('reply', 'is', null)
    .executeTakeFirst();
  if (numUpdatedRows === 0n) throw new AppError('not_found');
}
