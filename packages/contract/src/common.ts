import { z } from 'zod';

export const CATEGORY_CODES = [
	'nails',
	'pedicure',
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
export const CATEGORY_NAMES = {
	nails: 'Маникюр',
	pedicure: 'Педикюр',
	lashes: 'Ресницы',
	brows: 'Брови',
	pmu: 'Перманент',
	inj: 'Инъекции',
	hair: 'Волосы',
	makeup: 'Макияж',
	skin: 'Косметолог',
	massage: 'Массаж',
	laser: 'Лазер',
	tattoo: 'Татуировки',
} as const satisfies Record<CategoryCode, string>;

/** Medical procedures: clients see these services only after the master's documents are checked. */
export const DOCUMENT_CATEGORIES: readonly CategoryCode[] = ['inj', 'laser'];
export const needsDocuments = (category: CategoryCode): boolean => DOCUMENT_CATEGORIES.includes(category);

export const LANGUAGE_CODES = [
	'ru', 'en', 'uk', 'de', 'me', 'sr', 'bs', 'hr', 'sq', 'mk', 'sl', 'bg',
	'ro', 'hu', 'sk', 'cs', 'pl', 'el', 'tr', 'fr', 'it', 'es', 'pt', 'nl',
	'ar', 'fa', 'ur', 'hi', 'bn', 'zh', 'ja', 'ko', 'vi', 'id', 'kk', 'uz',
] as const; // prettier-ignore
export const languageCode = z.enum(LANGUAGE_CODES);
export type LanguageCode = z.infer<typeof languageCode>;

export const localDate = z.iso.date();
export const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
/** Money is always an integer number of minor units (euro cents). */
export const minorUnits = z.int().min(0).max(1_000_000_000);

/**
 * `startsAt` is the instant to send back to the API. `date` and `time` are the same moment
 * on the clock of the master's city, so clients never convert time zones themselves.
 */
export const slot = z.object({ startsAt: z.iso.datetime(), date: localDate, time: localTime });
export type Slot = z.infer<typeof slot>;
export const offeredSlot = slot.extend({ discountPercent: z.int().min(0).max(90) });
export type OfferedSlot = z.infer<typeof offeredSlot>;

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
	'upcoming_bookings',
] as const;
export const errorCode = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof errorCode>;
export const errorBody = z.object({ error: z.object({ code: errorCode, message: z.string() }) });

export const countryCode = z.string().regex(/^[A-Z]{2}$/);

export const city = z.object({
	id: z.uuid(),
	name: z.string(),
	/** By app language, where known. */
	names: z.partialRecord(z.string(), z.string()),
	countryCode,
	timezone: z.string(),
	currency: z.string(),
	lat: z.number(),
	lng: z.number(),
});
export type City = z.infer<typeof city>;

export const cityOption = z.object({
	geonameId: z.int(),
	name: z.string(),
	/** The matching spelling in another language, when the search used one. */
	localName: z.string().nullable(),
	/** The name in the language of the app, where known. */
	appName: z.string().nullable(),
	region: z.string().nullable(),
});
export type CityOption = z.infer<typeof cityOption>;

export const citySearchQuery = z.object({
	country: countryCode,
	q: z.string().max(60).optional(),
	lang: z.string().max(10).optional(),
});
export const citySearchResponse = z.object({ items: z.array(cityOption) });
export const chooseCityBody = z.union([
	z.object({ geonameId: z.int().positive() }),
	z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
]);
export type ChooseCityBody = z.infer<typeof chooseCityBody>;

export const appConfig = z.object({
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
