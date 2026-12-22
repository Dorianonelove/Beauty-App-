import { atMinute, weekdayOf } from './time';

export interface Interval {
  start: Date;
  end: Date;
}
export interface WeeklyHours {
  weekday: number;
  startMinute: number;
  endMinute: number;
}

export function workingIntervals(date: string, hours: WeeklyHours[], zone: string): Interval[] {
  const weekday = weekdayOf(date);
  return hours
    .filter((h) => h.weekday === weekday)
    .sort((a, b) => a.startMinute - b.startMinute)
    .map((h) => ({ start: atMinute(date, h.startMinute, zone), end: atMinute(date, h.endMinute, zone) }));
}

/** What is left of `base` after removing every `busy` interval. */
export function subtract(base: Interval[], busy: Interval[]): Interval[] {
  const sorted = [...busy].sort((a, b) => +a.start - +b.start);
  return base.flatMap((interval) => {
    const free: Interval[] = [];
    let cursor = interval.start;
    for (const b of sorted) {
      if (b.end <= cursor || b.start >= interval.end) continue;
      if (b.start > cursor) free.push({ start: cursor, end: b.start });
      cursor = b.end;
    }
    if (cursor < interval.end) free.push({ start: cursor, end: interval.end });
    return free;
  });
}

interface SlotInput {
  working: Interval[];
  busy: Interval[];
  durationMin: number;
  stepMin: number;
  now: Date;
}

/**
 * Start times at which the whole service fits into free working time. Besides the regular grid,
 * the moment a visit or a break ends is offered too, so a 50-minute visit leaves no unusable gap.
 */
export function freeStarts({ working, busy, durationMin, stepMin, now }: SlotInput): Date[] {
  const step = stepMin * 60_000;
  const duration = durationMin * 60_000;
  const starts = new Set<number>();
  for (const interval of working) {
    for (const gap of subtract([interval], busy)) {
      const fits = (t: number) => t > +now && t >= +gap.start && t + duration <= +gap.end;
      if (fits(+gap.start)) starts.add(+gap.start);
      const firstOnGrid = Math.ceil((+gap.start - +interval.start) / step);
      for (let t = +interval.start + firstOnGrid * step; t + duration <= +gap.end; t += step) {
        if (fits(t)) starts.add(t);
      }
    }
  }
  return [...starts].sort((a, b) => a - b).map((t) => new Date(t));
}
