import type { AvailabilityResponse, OfferedSlot, Rules } from '@beauty/contract';
import type { Db } from '../db';
import { freeStarts, type Interval, type WeeklyHours, workingIntervals } from '../domain/slots';
import { addDays, atMinute, toLocalDate, toSlot } from '../domain/time';

export async function loadHours(db: Db, masterIds: string[]): Promise<Map<string, WeeklyHours[]>> {
  const result = new Map<string, WeeklyHours[]>(masterIds.map((id) => [id, []]));
  if (masterIds.length === 0) return result;
  const rows = await db.selectFrom('working_hours').selectAll().where('master_id', 'in', masterIds).execute();
  for (const r of rows) {
    result
      .get(r.master_id)!
      .push({ weekday: r.weekday, startMinute: r.start_minute, endMinute: r.end_minute });
  }
  return result;
}

interface BusyOptions {
  now: Date;
  /** Nobody gets a discount on the visit they cancelled themselves. */
  viewerId?: string | undefined;
  excludeBookingId?: string | undefined;
}

/** Bookings and time blocks that overlap the range. Requests left unanswered no longer hold time. */
export async function loadBusy(
  db: Db,
  masterIds: string[],
  range: Interval,
  { now, excludeBookingId }: BusyOptions,
): Promise<Map<string, Interval[]>> {
  const result = new Map<string, Interval[]>(masterIds.map((id) => [id, []]));
  if (masterIds.length === 0) return result;
  let bookings = db
    .selectFrom('bookings')
    .select(['master_id', 'starts_at', 'ends_at'])
    .where('master_id', 'in', masterIds)
    .where('starts_at', '<', range.end)
    .where('ends_at', '>', range.start)
    .where((eb) =>
      eb.or([
        eb('status', 'in', ['confirmed', 'completed', 'no_show']),
        eb.and([eb('status', '=', 'pending'), eb('confirm_by', '>', now)]),
      ]),
    );
  if (excludeBookingId) bookings = bookings.where('id', '!=', excludeBookingId);
  const blocks = db
    .selectFrom('time_blocks')
    .select(['master_id', 'starts_at', 'ends_at'])
    .where('master_id', 'in', masterIds)
    .where('starts_at', '<', range.end)
    .where('ends_at', '>', range.start);
  for (const r of await bookings.unionAll(blocks).execute()) {
    result.get(r.master_id)!.push({ start: r.starts_at, end: r.ends_at });
  }
  return result;
}

type HotStarts = Map<string, Set<number>>;

/**
 * Starts of visits that clients cancelled for today or tomorrow, for masters who agreed to offer
 * such time at a discount. Whether the time is still free is up to the caller.
 */
export async function loadHotStarts(
  db: Db,
  masterIds: string[],
  { now, zone, viewerId }: { now: Date; zone: string; viewerId?: string | undefined },
): Promise<HotStarts> {
  const result: HotStarts = new Map();
  if (masterIds.length === 0) return result;
  let query = db
    .selectFrom('bookings as b')
    .innerJoin('masters as m', 'm.id', 'b.master_id')
    .select(['b.master_id', 'b.starts_at'])
    .where('b.master_id', 'in', masterIds)
    .where('m.hot_discount', '=', true)
    .where('b.status', '=', 'cancelled_by_client')
    .where('b.starts_at', '>', now)
    .where('b.starts_at', '<', atMinute(addDays(toLocalDate(now, zone), 1), 1440, zone));
  if (viewerId) query = query.where('b.client_id', '!=', viewerId);
  for (const r of await query.execute()) {
    const starts = result.get(r.master_id) ?? new Set();
    result.set(r.master_id, starts.add(+r.starts_at));
  }
  return result;
}

function toOffered(start: Date, zone: string, rules: Rules, hot: Set<number> | undefined): OfferedSlot {
  return { ...toSlot(start, zone), discountPercent: hot?.has(+start) ? rules.hotDiscountPercent : 0 };
}

const horizon = (now: Date, zone: string, rules: Rules) => {
  const today = toLocalDate(now, zone);
  const dates = Array.from({ length: rules.bookingHorizonDays }, (_, i) => addDays(today, i));
  const range = { start: atMinute(today, 0, zone), end: atMinute(dates.at(-1)!, 1440, zone) };
  return { today, dates, range };
};

interface AvailabilityInput extends BusyOptions {
  masterId: string;
  durationMin: number;
  zone: string;
  rules: Rules;
}

export async function getAvailability(db: Db, input: AvailabilityInput): Promise<AvailabilityResponse> {
  const { masterId, durationMin, zone, rules, now } = input;
  const { today, dates, range } = horizon(now, zone, rules);
  const hours = (await loadHours(db, [masterId])).get(masterId)!;
  const busy = (await loadBusy(db, [masterId], range, input)).get(masterId)!;
  const hot = (await loadHotStarts(db, [masterId], input)).get(masterId);
  return {
    today,
    days: dates.map((date) => {
      const working = workingIntervals(date, hours, zone);
      const starts = freeStarts({ working, busy, durationMin, stepMin: rules.slotStepMinutes, now });
      return {
        date,
        isWorkingDay: working.length > 0,
        slots: starts.map((s) => toOffered(s, zone, rules, hot)),
      };
    }),
  };
}

/** The nearest free start and the nearest discounted one, for many masters in four queries. */
export async function nextSlots(
  db: Db,
  masters: { id: string; durationMin: number }[],
  { zone, rules, now, viewerId }: { zone: string; rules: Rules; now: Date; viewerId?: string | undefined },
): Promise<Map<string, { next: OfferedSlot | null; hot: OfferedSlot | null }>> {
  const ids = masters.map((m) => m.id);
  const { dates, range } = horizon(now, zone, rules);
  const [hours, busy, hotStarts] = await Promise.all([
    loadHours(db, ids),
    loadBusy(db, ids, range, { now }),
    loadHotStarts(db, ids, { now, zone, viewerId }),
  ]);
  const result = new Map<string, { next: OfferedSlot | null; hot: OfferedSlot | null }>();
  for (const { id, durationMin } of masters) {
    const own = hotStarts.get(id);
    const found = { next: null as OfferedSlot | null, hot: null as OfferedSlot | null };
    result.set(id, found);
    for (const [index, date] of dates.entries()) {
      // Discounts exist only today and tomorrow, so there is no need to look further for them.
      if (found.next && (found.hot || !own || index > 1)) break;
      const starts = freeStarts({
        working: workingIntervals(date, hours.get(id)!, zone),
        busy: busy.get(id)!,
        durationMin,
        stepMin: rules.slotStepMinutes,
        now,
      });
      const hot = starts.find((s) => own?.has(+s));
      if (!found.next && starts[0]) found.next = toOffered(starts[0], zone, rules, own);
      if (!found.hot && hot) found.hot = toOffered(hot, zone, rules, own);
    }
  }
  return result;
}
