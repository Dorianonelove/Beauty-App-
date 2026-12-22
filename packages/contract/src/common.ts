import { z } from 'zod';

export const CATEGORY_CODES = ['nails', 'lashes', 'brows', 'makeup', 'skin', 'hair', 'massage'] as const;
export const categoryCode = z.enum(CATEGORY_CODES);
export type CategoryCode = z.infer<typeof categoryCode>;
export const CATEGORY_NAMES: Record<CategoryCode, string> = {
  nails: 'Маникюр',
  lashes: 'Ресницы',
  brows: 'Брови',
  makeup: 'Визаж',
  skin: 'Косметология',
  hair: 'Волосы',
  massage: 'Массаж',
};

/** Calendar date in the master's city, e.g. 2026-12-31. */
export const localDate = z.iso.date();
/** Wall-clock time in the master's city, e.g. 14:30. */
export const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** Money is always an integer number of minor units (kopecks, tiyn). */
export const minorUnits = z.int().min(0).max(1_000_000_000);

/**
 * `startsAt` is the instant to send back to the API. `date` and `time` are the same moment
 * on the clock of the master's city, so clients never convert time zones themselves.
 */
export const slot = z.object({ startsAt: z.iso.datetime(), date: localDate, time: localTime });
export type Slot = z.infer<typeof slot>;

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
] as const;
export const errorCode = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof errorCode>;
export const errorBody = z.object({ error: z.object({ code: errorCode, message: z.string() }) });

export const appConfig = z.object({
  cities: z.array(z.object({ id: z.uuid(), name: z.string(), currency: z.string(), timezone: z.string() })),
  legalVersion: z.string(),
  rules: z.object({
    lateCancelHours: z.int(),
    manualConfirmHours: z.int(),
    noShowWarningCount: z.int(),
    disputeDays: z.int(),
    reviewDays: z.int(),
    bookingHorizonDays: z.int(),
    slotStepMinutes: z.int(),
  }),
});
export type AppConfig = z.infer<typeof appConfig>;
export type Rules = AppConfig['rules'];
