import type { Language } from './languages';

/** Phones do not know these names in every language, so they come with the app. Sunday is first. */
const OWN_NAMES: Partial<Record<Language['code'], { days: string[]; months: string[] }>> = {
  sq: {
    days: ['e diel', 'e hënë', 'e martë', 'e mërkurë', 'e enjte', 'e premte', 'e shtunë'],
    months: ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'],
  },
  mk: {
    days: ['недела', 'понеделник', 'вторник', 'среда', 'четврток', 'петок', 'сабота'],
    months: ['јануари', 'февруари', 'март', 'април', 'мај', 'јуни', 'јули', 'август', 'септември', 'октомври', 'ноември', 'декември'],
  },
  kk: {
    days: ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'],
    months: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
  },
  uz: {
    days: ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'],
    months: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  },
}; // prettier-ignore

const NBSP = '\u00a0';

export const currencySymbol = (currency: string): string => (currency === 'EUR' ? '€' : currency);

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export const dayOfMonth = (date: string): number => Number(date.slice(8));
export const capitalize = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1);

type Parts = { weekday?: 'short' | 'long'; day?: 'numeric'; month?: 'short' | 'long' };

/** Prices, numbers, dates and durations the way one language writes them. */
export function createFormat(
  { code, locale, rtl }: Language,
  t: (key: 'сегодня' | 'завтра' | 'ч' | 'мин') => string,
) {
  const own = OWN_NAMES[code];
  // The formats of these languages are missing on some phones too; the Russian ones look the same.
  const numbers = own ? 'ru-RU' : locale;
  const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();
  const cached = <T extends Intl.NumberFormat | Intl.DateTimeFormat>(key: string, make: () => T): T => {
    const known = cache.get(key) as T | undefined;
    if (known) return known;
    const made = make();
    cache.set(key, made);
    return made;
  };

  const money = (minor: number, currency: string): string => {
    const digits = minor % 100 ? 2 : 0;
    return cached(`${currency}${digits}`, () => {
      const options = {
        style: 'currency',
        currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      };
      return new Intl.NumberFormat(numbers, options as Intl.NumberFormatOptions);
    }).format(minor / 100);
  };

  const decimal = (n: number): string =>
    cached(
      'decimal',
      () => new Intl.NumberFormat(numbers, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    ).format(n);

  /**
   * Dates arrive from the API as plain "2026-12-31" in the master's city. They are read and written
   * in UTC, so the phone's own time zone can never shift a visit.
   */
  const date = (value: string, parts: Parts): string => {
    const at = new Date(`${value}T00:00:00Z`);
    if (own) {
      const day = own.days[at.getUTCDay()]!;
      const month = own.months[at.getUTCMonth()]!;
      return [
        parts.weekday && (parts.weekday === 'short' ? day.replace(/^e /, '').slice(0, 3) : day),
        parts.day && at.getUTCDate(),
        parts.month && (parts.month === 'short' ? month.slice(0, 3) : month),
      ]
        .filter(Boolean)
        .join(' ');
    }
    const text = cached(
      JSON.stringify(parts),
      () => new Intl.DateTimeFormat(locale, { ...parts, timeZone: 'UTC' }),
    ).format(at);
    return code === 'me' || code === 'bs' ? text.replace(/^sreda/, 'srijeda').replace(/^sre/, 'sri') : text;
  };

  /** "today", "tomorrow" or "Fri 25 Dec". */
  const day = (value: string, today: string): string => {
    if (value === today) return t('сегодня');
    if (value === addDays(today, 1)) return t('завтра');
    return date(value, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\.$/, '');
  };
  const joiner = code === 'ru' ? ' в ' : code === 'uk' ? ' о ' : rtl ? '، ' : ', ';

  return {
    money,
    decimal,
    date,
    day,
    fullDate: (value: string) => capitalize(date(value, { weekday: 'long', day: 'numeric', month: 'long' })),
    weekday: (value: string) => date(value, { weekday: 'short' }),
    when: (slot: { date: string; time: string }, today: string) => day(slot.date, today) + joiner + slot.time,
    duration: (minutes: number) => {
      const h = Math.floor(minutes / 60);
      const m = minutes % 60;
      return [h && `${h}${NBSP}${t('ч')}`, m && `${m}${NBSP}${t('мин')}`].filter(Boolean).join(' ');
    },
  };
}
export type Format = ReturnType<typeof createFormat>;
