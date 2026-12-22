import { dayLabel, duration, money, normalizePhone, plural } from '@/lib/format';
import { dayProblem, timeOptions, toDays, toIntervals } from '@/lib/schedule';

it('formats money, durations and counts the Russian way', () => {
  expect(money(190_000, 'RUB')).toBe('1\u00a0900\u00a0₽');
  expect(money(1_234_567_50, 'KZT')).toBe('1\u00a0234\u00a0567,50\u00a0₸');
  expect(duration(90)).toBe('1\u00a0ч 30\u00a0мин');
  expect([1, 3, 5, 11, 12, 21, 112].map((n) => plural(n, 'а', 'б', 'в').split('\u00a0')[1])).toEqual([
    'а', 'б', 'в', 'в', 'в', 'а', 'в',
  ]); // prettier-ignore
});

it('names days relative to the city, across a year boundary', () => {
  expect(dayLabel('2026-12-31', '2026-12-31')).toBe('сегодня');
  expect(dayLabel('2027-01-01', '2026-12-31')).toBe('завтра');
  expect(dayLabel('2027-01-02', '2026-12-31')).toBe('сб, 2 января');
});

it('understands phones the way people type them', () => {
  expect(normalizePhone('8 (999) 123-45-67')).toBe('+79991234567');
  expect(normalizePhone('999 123 45 67')).toBe('+79991234567');
  expect(normalizePhone('+998 90 123 45 67')).toBe('+998901234567');
  expect(normalizePhone('+7 999 123')).toBeNull();
});

it('turns a day with a break into two intervals and back', () => {
  const days = [
    { weekday: 1, start: '10:00', end: '19:00', pause: { start: '14:00', end: '15:00' } },
    { weekday: 3, start: '12:00', end: '20:00', pause: null },
  ];
  expect(toIntervals(days)).toHaveLength(3);
  expect(toDays(toIntervals(days))).toEqual(days);
  expect(dayProblem(days[0]!)).toBeNull();
  expect(dayProblem({ ...days[0]!, end: '14:30' })).not.toBeNull();
  expect(dayProblem({ ...days[1]!, end: '11:00' })).not.toBeNull();
});

it('keeps uneven ends of a gap in the list of times', () => {
  expect(timeOptions('10:50', '12:00')).toEqual(['10:50', '11:00', '11:30', '12:00']);
});
