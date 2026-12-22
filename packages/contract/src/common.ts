import { z } from 'zod';

/** In the order in which the app shows them. */
export const CATEGORY_CODES = [
  'nails',
  'lashes',
  'brows',
  'pmu',
  'inj',
  'hair',
  'makeup',
  'skin',
  'massage',
  'laser',
  'tattoo',
] as const;
export const categoryCode = z.enum(CATEGORY_CODES);
export type CategoryCode = z.infer<typeof categoryCode>;
/** Source names. The app translates them like any other phrase. */
export const CATEGORY_NAMES = {
  nails: 'Маникюр',
  lashes: 'Ресницы',
  brows: 'Брови',
  pmu: 'Перманент',
  inj: 'Инъекции',
  hair: 'Волосы',
  makeup: 'Мейк-ап',
  skin: 'Косметолог',
  massage: 'Массаж',
  laser: 'Лазер',
  tattoo: 'Татуировки',
} as const satisfies Record<CategoryCode, string>;

/** Medical procedures: clients see these services only after the master's documents are checked. */
export const DOCUMENT_CATEGORIES: readonly CategoryCode[] = ['inj', 'laser'];
export const needsDocuments = (category: CategoryCode): boolean => DOCUMENT_CATEGORIES.includes(category);

/** Languages of the interface, which are also the languages a master can say they speak. */
export const LANGUAGE_CODES = [
  'ru', 'en', 'uk', 'de', 'me', 'sr', 'bs', 'hr', 'sq', 'mk', 'sl', 'bg',
  'ro', 'hu', 'sk', 'cs', 'pl', 'el', 'tr', 'fr', 'it', 'es', 'pt', 'nl',
  'ar', 'fa', 'ur', 'hi', 'bn', 'zh', 'ja', 'ko', 'vi', 'id', 'kk', 'uz',
] as const; // prettier-ignore
export const languageCode = z.enum(LANGUAGE_CODES);
export type LanguageCode = z.infer<typeof languageCode>;

/** Calendar date in the master's city, e.g. 2026-12-31. */
export const localDate = z.iso.date();
/** Wall-clock time in the master's city, e.g. 14:30. */
export const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** Money is always an integer number of minor units (euro cents). */
export const minorUnits = z.int().min(0).max(1_000_000_000);

/**
 * `startsAt` is the instant to send back to the API. `date` and `time` are the same moment
 * on the clock of the master's city, so clients never convert time zones themselves.
 */
export const slot = z.object({ startsAt: z.iso.datetime(), date: localDate, time: localTime });
export type Slot = z.infer<typeof slot>;
/** Free time a client can take. The discount is above zero when somebody cancelled at short notice. */
export const offeredSlot = slot.extend({ discountPercent: z.int().min(0).max(90) });
export type OfferedSlot = z.infer<typeof offeredSlot>;

/** Discounted prices are rounded to whole euros, the same way on the screen and in the booking. */
export const discounted = (priceMinor: number, percent: number): number =>
  percent === 0 ? priceMinor : Math.max(100, Math.round((priceMinor * (100 - percent)) / 10_000) * 100);

export const idParams = z.object({ id: z.uuid() });
export const ok = z.object({ ok: z.literal(true) });

export const ERROR_CODES = [
  'validation',
  'unauthorized',
  'forbidden',
  'not_found',
  'rate_limited',
  'internal',
  'consent_required',
  'code_invalid',
  'code_expired',
  'user_blocked',
  'slot_taken',
  'own_service',
  'wrong_status',
  'too_late',
  'review_exists',
  'time_occupied',
  'profile_incomplete',
  'photo_invalid',
  'too_many_photos',
  'document_invalid',
  'documents_required',
] as const;
export const errorCode = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof errorCode>;
export const errorBody = z.object({ error: z.object({ code: errorCode, message: z.string() }) });

export const appConfig = z.object({
  cities: z.array(z.object({ id: z.uuid(), name: z.string(), currency: z.string(), timezone: z.string() })),
  /** Shown as "soon" in the list of cities. */
  upcomingCities: z.array(z.string()),
  legalVersion: z.string(),
  rules: z.object({
    lateCancelHours: z.int(),
    manualConfirmHours: z.int(),
    noShowWarningCount: z.int(),
    disputeDays: z.int(),
    reviewDays: z.int(),
    bookingHorizonDays: z.int(),
    slotStepMinutes: z.int(),
    hotDiscountPercent: z.int(),
  }),
});
export type AppConfig = z.infer<typeof appConfig>;
export type Rules = AppConfig['rules'];
