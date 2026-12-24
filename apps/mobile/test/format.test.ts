import { SERVICE_TITLES, WORK_TAGS } from '@beauty/contract';
import { createI18n, languageOf, LANGUAGES } from '@/i18n';
import { guessLanguage } from '@/i18n/languages';
import { normalizePhone } from '@/lib/phone';
import { dayProblem, timeOptions, toDays, toIntervals } from '@/lib/schedule';
import { budva } from '@/maps/budva';
import { clampView, fitView, groupPins } from '@/maps/view';

const ru = createI18n(languageOf('ru'));

it('has every phrase in every language, with the same places for numbers', () => {
  const source = Object.keys(languageOf('ru').messages).sort();
  for (const { code, messages } of LANGUAGES) {
    expect([code, Object.keys(messages).sort()]).toEqual([code, source]);
    for (const [key, text] of Object.entries(messages)) {
      expect([code, key, text.trim() !== '' && text.includes('{0}') === key.includes('{0}')]).toEqual([
        code,
        key,
        true,
      ]);
    }
  }
  const fromServer = [...Object.values(SERVICE_TITLES), ...Object.values(WORK_TAGS)].flat();
  expect(fromServer.filter((name) => !source.includes(name))).toEqual([]);
});

it('formats money and durations', () => {
  expect(ru.money(25_00, 'EUR')).toBe('25\u00a0€');
  expect(ru.money(1_234_567_50, 'EUR')).toBe('1\u00a0234\u00a0567,50\u00a0€');
  expect(ru.duration(90)).toBe('1\u00a0ч 30\u00a0мин');
});

it('names days relative to the city, across a year boundary', () => {
  expect(ru.day('2026-12-31', '2026-12-31')).toBe('сегодня');
  expect(ru.when({ date: '2027-01-01', time: '10:00' }, '2026-12-31')).toBe('завтра в 10:00');
  expect(ru.day('2027-01-02', '2026-12-31')).toBe('сб, 2 янв');
  expect(createI18n(languageOf('uz')).fullDate('2027-01-02')).toBe('Shanba 2 yanvar');
});

it('finds services by a word in the language of the reader', () => {
  const de = createI18n(languageOf('de'));
  expect(de.matching('wimpern', ['Ресницы', 'Маникюр'])).toEqual(['Ресницы']);
  expect(de.matching('  ', ['Ресницы'])).toEqual([]);
});

it('starts in the language of the phone', () => {
  expect(guessLanguage(['fi-FI', 'uk-UA'])).toBe('uk');
  expect(guessLanguage(['sr-Latn-ME'])).toBe('me');
});

it('understands phones the way people type them', () => {
  expect(normalizePhone('067 123 456')).toBe('+38267123456');
  expect(normalizePhone('+382 67 123-456')).toBe('+38267123456');
  expect(normalizePhone('00381 64 1234567')).toBe('+381641234567');
  expect(normalizePhone('+7 (999) 123-45-67')).toBe('+79991234567');
  expect(normalizePhone('067 12')).toBeNull();
  expect(normalizePhone('8 999 123-45-67', 'RU')).toBe('+79991234567');
  expect(normalizePhone('8 999 123-45-67')).toBeNull();
  expect(normalizePhone('030 901820', 'DE')).toBe('+4930901820');
  expect(normalizePhone('+298 201234')).toBe('+298201234');
  expect(normalizePhone('+382 067 123 456')).toBe('+38267123456');
});

it('never shows emptiness around the map and joins pins that are too close', () => {
  const box = { width: 390, height: 600 };
  const far = clampView({ x: -500, y: 9_000, w: 99_999 }, budva, box);
  expect(far.x - far.w / 2).toBeGreaterThanOrEqual(0);
  expect(far.y + (far.w * box.height) / box.width / 2).toBeLessThanOrEqual(budva.height + 0.001);
  const pins = [{ x: 1000, y: 800 }, { x: 1010, y: 800 }, { x: 1400, y: 900 }].map((at) => ({ at })); // prettier-ignore
  const view = fitView(pins.map((p) => p.at), budva, box, 520); // prettier-ignore
  expect(Math.abs(1400 - view.x)).toBeLessThan(view.w / 2);
  expect(groupPins(pins, box.width / view.w).map((g) => g.length)).toEqual([2, 1]);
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
