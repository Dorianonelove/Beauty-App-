import { describe, expect, it } from 'vitest';
import { freeStarts, type Interval, subtract, workingIntervals } from '../src/domain/slots';
import { atMinute, atTime, toLocalTime, toSlot } from '../src/domain/time';

const zone = 'Europe/Moscow';
const span = (start: string, end: string): Interval => ({
  start: atTime('2026-06-01', start, zone),
  end: atTime('2026-06-01', end, zone),
});
const times = (working: Interval[], busy: Interval[], durationMin: number, now = '00:00') =>
  freeStarts({ working, busy, durationMin, stepMin: 30, now: atTime('2026-06-01', now, zone) }).map((d) =>
    toLocalTime(d, zone),
  );

describe('freeStarts', () => {
  it('only offers starts where the whole service fits before closing', () => {
    expect(times([span('10:00', '12:00')], [], 90)).toEqual(['10:00', '10:30']);
  });

  it('a long service closes every overlapping start, touching visits are fine', () => {
    expect(times([span('10:00', '15:00')], [span('12:00', '13:30')], 90)).toEqual([
      '10:00',
      '10:30',
      '13:30',
    ]);
  });

  it('offers the moment a visit ends even when it is off the grid', () => {
    expect(times([span('10:00', '13:00')], [span('10:00', '10:50')], 60)).toEqual([
      '10:50',
      '11:00',
      '11:30',
      '12:00',
    ]);
  });

  it('never runs over a break between two working intervals', () => {
    expect(times([span('10:00', '12:00'), span('13:00', '14:00')], [], 60)).toEqual([
      '10:00',
      '10:30',
      '11:00',
      '13:00',
    ]);
  });

  it('hides times that have passed', () => {
    expect(times([span('10:00', '12:00')], [], 30, '10:30')).toEqual(['11:00', '11:30']);
  });
});

describe('subtract', () => {
  it('handles overlapping and nested busy time', () => {
    const busy = [span('09:00', '11:00'), span('10:00', '10:30'), span('12:00', '13:00')];
    expect(subtract([span('10:00', '14:00')], busy)).toEqual([
      span('11:00', '12:00'),
      span('13:00', '14:00'),
    ]);
  });
});

describe('time zones', () => {
  it('keeps the wall clock on days when clocks change', () => {
    // Berlin switches to summer time on 2026-03-29.
    const hours = [{ weekday: 7, startMinute: 600, endMinute: 660 }];
    const [day] = workingIntervals('2026-03-29', hours, 'Europe/Berlin');
    expect(day!.start.toISOString()).toBe('2026-03-29T08:00:00.000Z');
    expect(toSlot(day!.start, 'Europe/Berlin')).toMatchObject({ date: '2026-03-29', time: '10:00' });
  });

  it('treats minute 1440 as the next midnight', () => {
    expect(atMinute('2026-12-31', 1440, 'UTC').toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});
