import type { Slot } from '@beauty/contract';
import { DateTime } from 'luxon';

/**
 * All instants are stored and compared as UTC `Date`s. A wall-clock date or time only exists
 * together with the time zone of the master's city.
 */
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

const inZone = (at: Date, zone: string) => DateTime.fromJSDate(at, { zone });

export const toLocalDate = (at: Date, zone: string): string => inZone(at, zone).toFormat('yyyy-MM-dd');
export const toLocalTime = (at: Date, zone: string): string => inZone(at, zone).toFormat('HH:mm');

export const toSlot = (at: Date, zone: string): Slot => ({
  startsAt: at.toISOString(),
  date: toLocalDate(at, zone),
  time: toLocalTime(at, zone),
});

export const addDays = (date: string, days: number): string =>
  DateTime.fromISO(date, { zone: 'utc' }).plus({ days }).toFormat('yyyy-MM-dd');

export const weekdayOf = (date: string): number => DateTime.fromISO(date, { zone: 'utc' }).weekday;

/** Midnight as minute 1440 is allowed and means the start of the next day. */
export function atMinute(date: string, minute: number, zone: string): Date {
  const day = minute === 1440 ? addDays(date, 1) : date;
  const m = minute % 1440;
  return DateTime.fromISO(day, { zone })
    .set({ hour: Math.floor(m / 60), minute: m % 60 })
    .toJSDate();
}

export const minuteOf = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export const atTime = (date: string, time: string, zone: string): Date =>
  atMinute(date, minuteOf(time), zone);
export const minuteToTime = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
