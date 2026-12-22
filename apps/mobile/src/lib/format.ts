const MONTHS = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
]; // prettier-ignore
const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const SYMBOLS: Record<string, string> = { RUB: '₽', KZT: '₸', BYN: 'Br', UZS: 'сум' };
const NBSP = '\u00a0';

/** 190000 kopecks become "1 900 ₽". */
export function money(minor: number, currency: string): string {
  const whole = String(Math.floor(minor / 100)).replace(/\B(?=(\d{3})+$)/g, NBSP);
  const cents = minor % 100;
  return `${whole}${cents ? `,${String(cents).padStart(2, '0')}` : ''}${NBSP}${SYMBOLS[currency] ?? currency}`;
}

export const decimal = (n: number): string => n.toFixed(1).replace('.', ',');

export function plural(n: number, one: string, few: string, many: string): string {
  const tens = n % 100;
  const ones = n % 10;
  if (ones === 1 && tens !== 11) return `${n}${NBSP}${one}`;
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return `${n}${NBSP}${few}`;
  return `${n}${NBSP}${many}`;
}

export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}${NBSP}ч`, m && `${m}${NBSP}мин`].filter(Boolean).join(' ');
}

// Dates arrive from the API as plain "2026-12-31" in the master's city. They are only taken apart
// here, never converted, so the phone's own time zone cannot shift a visit.
const parts = (date: string) => {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return { month: MONTHS[m - 1]!, day: d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
};

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const dayOfMonth = (date: string): number => parts(date).day;
export const weekdayShort = (date: string): string => WEEKDAYS_SHORT[parts(date).weekday]!;

/** "сегодня", "завтра" or "пт, 25 декабря". */
export function dayLabel(date: string, today: string): string {
  if (date === today) return 'сегодня';
  if (date === addDays(today, 1)) return 'завтра';
  const { month, day, weekday } = parts(date);
  return `${WEEKDAYS_SHORT[weekday]}, ${day} ${month}`;
}

export const fullDate = (date: string): string => {
  const { month, day, weekday } = parts(date);
  return `${WEEKDAYS[weekday]}, ${day} ${month}`;
};

export const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Accepts a phone the way people type it. A leading 8 is the domestic form of +7.
 * Returns E.164, or null while the number is incomplete.
 */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (!input.trim().startsWith('+')) {
    if (digits.length === 11 && digits.startsWith('8')) digits = `7${digits.slice(1)}`;
    else if (digits.length === 10 && /^[79]/.test(digits)) digits = `7${digits}`;
  }
  const phone = `+${digits}`;
  return /^\+[1-9]\d{9,14}$/.test(phone) ? phone : null;
}
