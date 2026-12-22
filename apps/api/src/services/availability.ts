import type { AvailabilityResponse, Rules, Slot } from '@beauty/contract';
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
  return {
    today,
    days: dates.map((date) => {
      const working = workingIntervals(date, hours, zone);
      const starts = freeStarts({ working, busy, durationMin, stepMin: rules.slotStepMinutes, now });
      return { date, isWorkingDay: working.length > 0, slots: starts.map((s) => toSlot(s, zone)) };
    }),
  };
}

/** The nearest free start for many masters at once, using three queries in total. */
export async function nextSlots(
  db: Db,
  masters: { id: string; durationMin: number }[],
  { zone, rules, now }: { zone: string; rules: Rules; now: Date },
): Promise<Map<string, Slot | null>> {
  const ids = masters.map((m) => m.id);
  const { dates, range } = horizon(now, zone, rules);
  const [hours, busy] = await Promise.all([loadHours(db, ids), loadBusy(db, ids, range, { now })]);
  const result = new Map<string, Slot | null>();
  for (const { id, durationMin } of masters) {
    result.set(id, null);
    for (const date of dates) {
      const working = workingIntervals(date, hours.get(id)!, zone);
      const [first] = freeStarts({
        working,
        busy: busy.get(id)!,
        durationMin,
        stepMin: rules.slotStepMinutes,
        now,
      });
      if (first) {
        result.set(id, toSlot(first, zone));
        break;
      }
    }
  }
  return result;
}
