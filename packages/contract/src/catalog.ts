import { z } from 'zod';
import { categoryCode, type LanguageCode, languageCode, localDate, minorUnits, offeredSlot } from './common';
import { photo } from './works';

export const service = z.object({
	id: z.uuid(),
	category: categoryCode,
	title: z.string(),
	priceMinor: minorUnits,
	currency: z.string(),
	durationMin: z.int(),
});
export type Service = z.infer<typeof service>;

export const masterFeatures = z.object({
	kidsAllowed: z.boolean(),
	parking: z.boolean(),
	sterileTools: z.boolean(),
});

export type MasterFeatures = z.infer<typeof masterFeatures>;

export const masterCard = masterFeatures.extend({
	id: z.uuid(),
	slug: z.string(),
	name: z.string(),
	categories: z.array(categoryCode),
	address: z.string(),
	location: z.object({ lat: z.number(), lng: z.number() }).nullable(),
	languages: z.array(languageCode),
	documentsVerified: z.boolean(),
	rating: z.number().nullable(),
	reviewCount: z.int(),
	distanceKm: z.number().nullable(),
	priceFromMinor: minorUnits,
	currency: z.string(),
	matchedService: z.object({ title: z.string(), priceMinor: minorUnits }).nullable(),
	nextSlot: offeredSlot.nullable(),
	cover: photo.nullable(),
});
export type MasterCard = z.infer<typeof masterCard>;

const flag = z.stringbool().optional();
const listOf = <T extends z.ZodType>(item: T, max: number) =>
	z.preprocess((v) => (v === undefined || Array.isArray(v) ? v : [v]), z.array(item).max(max).optional());

export const CATALOG_SORTS = ['rating', 'distance', 'price'] as const;
export const catalogQuery = z
	.object({
		cityId: z.uuid(),
		category: categoryCode.optional(),
		q: z.string().trim().max(80).optional(),
		terms: listOf(z.string().max(80), 60),
		languages: listOf(languageCode, 40),
		soon: flag,
		/** Only masters with a free time on this day, in their own city. */
		date: localDate.optional(),
		/** Exact service titles, any of which is enough. */
		titles: listOf(z.string().max(80), 40),
		/** Only masters who have a discounted time right now. */
		discounted: flag,
		maxDistanceKm: z.coerce.number<number>().positive().max(100).optional(),
		minPriceMinor: z.coerce.number<number>().int().min(0).optional(),
		maxPriceMinor: z.coerce.number<number>().int().positive().optional(),
		kidsAllowed: flag,
		parking: flag,
		sterileTools: flag,
		lat: z.coerce.number<number>().min(-90).max(90).optional(),
		lng: z.coerce.number<number>().min(-180).max(180).optional(),
		sort: z.enum(CATALOG_SORTS).default('rating'),
		offset: z.coerce.number<number>().int().min(0).default(0),
		limit: z.coerce.number<number>().int().min(1).max(500).default(20),
	})
	.refine((v) => (v.lat === undefined) === (v.lng === undefined), 'lat and lng go together')
	.refine(
		(v) => v.lat !== undefined || (v.sort !== 'distance' && v.maxDistanceKm === undefined),
		'distance needs lat and lng',
	);
export type CatalogQuery = Omit<z.input<typeof catalogQuery>, 'terms' | 'titles' | 'languages'> & {
	terms?: string[];
	titles?: string[];
	languages?: LanguageCode[];
};

export const catalogResponse = z.object({
	today: localDate,
	total: z.int(),
	items: z.array(masterCard),
	/** The dearest service among the city's masters, for the top of the price slider. */
	priceCeilingMinor: minorUnits,
});
export type CatalogResponse = z.infer<typeof catalogResponse>;

export const masterProfile = masterCard.extend({
	today: localDate,
	about: z.string(),
	phone: z.string().nullable(),
	services: z.array(service),
	scores: z.object({ quality: z.number(), cleanliness: z.number(), punctuality: z.number() }).nullable(),
});
export type MasterProfile = z.infer<typeof masterProfile>;
export const masterRef = z.object({ ref: z.string().min(1).max(80) });

export const review = z.object({
	id: z.uuid(),
	authorName: z.string(),
	quality: z.int(),
	cleanliness: z.int(),
	punctuality: z.int(),
	text: z.string(),
	reply: z.string().nullable(),
	date: localDate,
});
export type Review = z.infer<typeof review>;
export const pageQuery = z.object({
	offset: z.coerce.number<number>().int().min(0).default(0),
	limit: z.coerce.number<number>().int().min(1).max(50).default(20),
});
export const reviewsResponse = z.object({ total: z.int(), items: z.array(review) });

export const availabilityQuery = z.object({
	serviceIds: listOf(z.uuid(), 10),
	rescheduleBookingId: z.uuid().optional(),
});
export const availabilityResponse = z.object({
	today: localDate,
	days: z.array(z.object({ date: localDate, isWorkingDay: z.boolean(), slots: z.array(offeredSlot) })),
});
export type AvailabilityResponse = z.infer<typeof availabilityResponse>;

export const favoritesResponse = z.object({ today: localDate, items: z.array(masterCard) });

export const hotOffer = z.object({
	master: z.object({
		id: z.uuid(),
		name: z.string(),
		distanceKm: z.number().nullable(),
		cover: photo.nullable(),
		category: categoryCode,
	}),
	slot: offeredSlot,
	service,
	priceMinor: minorUnits,
});
export type HotOffer = z.infer<typeof hotOffer>;
export const hotQuery = z.object({
	cityId: z.uuid(),
	category: categoryCode.optional(),
	titles: listOf(z.string().max(80), 40),
	lat: z.coerce.number<number>().min(-90).max(90).optional(),
	lng: z.coerce.number<number>().min(-180).max(180).optional(),
});
export const hotResponse = z.object({ today: localDate, items: z.array(hotOffer) });
export type HotResponse = z.infer<typeof hotResponse>;

export const waitlistParams = z.object({ id: z.uuid(), date: localDate });
export const waitlistBody = z.object({ durationMin: z.int().min(15).max(1440) });
export const waitlistResponse = z.object({
	today: localDate,
	items: z.array(
		z.object({
			master: z.object({ id: z.uuid(), name: z.string() }),
			date: localDate,
			slot: offeredSlot.nullable(),
		}),
	),
});
export type WaitlistResponse = z.infer<typeof waitlistResponse>;

export const SERVICE_TITLES = {
	nails: ['Маникюр с гель-лаком', 'Маникюр без покрытия', 'Наращивание ногтей', 'Педикюр с покрытием'],
	lashes: ['Классическое наращивание', 'Объём 2D', 'Ламинирование ресниц'],
	brows: ['Коррекция и окрашивание', 'Ламинирование бровей', 'Только коррекция'],
	pmu: ['Перманент бровей', 'Перманент губ'],
	inj: ['Увеличение губ', 'Биоревитализация'],
	hair: ['Стрижка с укладкой', 'Окрашивание в один тон', 'Укладка'],
	makeup: ['Дневной макияж', 'Вечерний макияж', 'Свадебный образ с пробой'],
	skin: ['Чистка лица', 'Уход с увлажнением', 'Консультация'],
	massage: ['Массаж спины', 'Общий массаж', 'Массаж лица'],
	laser: ['Лазерная эпиляция ног', 'Лазерная эпиляция подмышек'],
	tattoo: ['Мини-татуировка', 'Татуировка по эскизу'],
} as const satisfies Record<z.infer<typeof categoryCode>, readonly string[]>;
