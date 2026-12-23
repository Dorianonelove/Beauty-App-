import { z } from 'zod';
import { categoryCode, type LanguageCode, languageCode, localDate, minorUnits, offeredSlot } from './common';
import { photo } from './works';

export const service = z.object({
  id: z.uuid(),
  category: categoryCode,
  /** One of SERVICE_TITLES, which the app translates, or the master's own words. */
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
  /** Set when the master offers procedures that need documents and has shown them. */
  documentsVerified: z.boolean(),
  /** Average over all visible reviews, null while there are none. */
  rating: z.number().nullable(),
  reviewCount: z.int(),
  distanceKm: z.number().nullable(),
  priceFromMinor: minorUnits,
  currency: z.string(),
  /** The cheapest service inside the asked price range; null when no range was asked for. */
  matchedService: z.object({ title: z.string(), priceMinor: minorUnits }).nullable(),
  nextSlot: offeredSlot.nullable(),
  /** The latest visible work. */
  cover: photo.nullable(),
});
export type MasterCard = z.infer<typeof masterCard>;

const flag = z.stringbool().optional();
/** Repeated query parameters arrive as an array, a single one as a plain value. */
const listOf = <T extends z.ZodType>(item: T, max: number) =>
  z.preprocess((v) => (v === undefined || Array.isArray(v) ? v : [v]), z.array(item).max(max).optional());

export const CATALOG_SORTS = ['rating', 'distance', 'price'] as const;
export const catalogQuery = z
  .object({
    cityId: z.uuid(),
    category: categoryCode.optional(),
    q: z.string().trim().max(80).optional(),
    /** Source phrases (service and category names) whose translation matches what was typed. */
    terms: listOf(z.string().max(80), 60),
    /** Speaks at least one of these. */
    languages: listOf(languageCode, 40),
    /** Has free time today or tomorrow. */
    soon: flag,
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
    /** The map asks for everybody at once. */
    limit: z.coerce.number<number>().int().min(1).max(500).default(20),
  })
  .refine((v) => (v.lat === undefined) === (v.lng === undefined), 'lat and lng go together')
  .refine(
    (v) => v.lat !== undefined || (v.sort !== 'distance' && v.maxDistanceKm === undefined),
    'distance needs lat and lng',
  );
/** What the app sends. The lists are named here, because the schema also accepts a single value. */
export type CatalogQuery = Omit<z.input<typeof catalogQuery>, 'terms' | 'languages'> & {
  terms?: string[];
  languages?: LanguageCode[];
};

export const catalogResponse = z.object({ today: localDate, total: z.int(), items: z.array(masterCard) });
export type CatalogResponse = z.infer<typeof catalogResponse>;

export const masterProfile = masterCard.extend({
  today: localDate,
  about: z.string(),
  phone: z.string().nullable(),
  services: z.array(service),
  scores: z.object({ quality: z.number(), cleanliness: z.number(), punctuality: z.number() }).nullable(),
});
export type MasterProfile = z.infer<typeof masterProfile>;
/** A master is addressed by id inside the app and by slug in public links. */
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
  /** When moving a booking, its own time counts as free. Requires auth. */
  rescheduleBookingId: z.uuid().optional(),
});
export const availabilityResponse = z.object({
  today: localDate,
  days: z.array(z.object({ date: localDate, isWorkingDay: z.boolean(), slots: z.array(offeredSlot) })),
});
export type AvailabilityResponse = z.infer<typeof availabilityResponse>;

export const favoritesResponse = z.object({ today: localDate, items: z.array(masterCard) });

/** A visit somebody cancelled shortly before it. */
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
  lat: z.coerce.number<number>().min(-90).max(90).optional(),
  lng: z.coerce.number<number>().min(-180).max(180).optional(),
});
export const hotResponse = z.object({ today: localDate, items: z.array(hotOffer) });
export type HotResponse = z.infer<typeof hotResponse>;

/** The client wants to know when a fully booked day gets free time. */
export const waitlistParams = z.object({ id: z.uuid(), date: localDate });
export const waitlistBody = z.object({ durationMin: z.int().min(15).max(1440) });
export const waitlistResponse = z.object({
  today: localDate,
  items: z.array(
    z.object({
      master: z.object({ id: z.uuid(), name: z.string() }),
      date: localDate,
      /** The first free time on that day, null while there is none. */
      slot: offeredSlot.nullable(),
    }),
  ),
});
export type WaitlistResponse = z.infer<typeof waitlistResponse>;

/** Ready names in every language of the app. A master may still type their own. */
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
