import { z } from 'zod';
import { categoryCode, localDate, minorUnits, slot } from './common';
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

export const masterCard = masterFeatures.extend({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  categories: z.array(categoryCode),
  district: z.string(),
  /** Average over all visible reviews, null while there are none. */
  rating: z.number().nullable(),
  reviewCount: z.int(),
  distanceKm: z.number().nullable(),
  priceFromMinor: minorUnits,
  currency: z.string(),
  nextSlot: slot.nullable(),
  /** The latest visible work. */
  cover: photo.nullable(),
});
export type MasterCard = z.infer<typeof masterCard>;

const flag = z.stringbool().optional();

export const CATALOG_SORTS = ['rating', 'distance', 'price'] as const;
export const catalogQuery = z
  .object({
    cityId: z.uuid(),
    category: categoryCode.optional(),
    q: z.string().trim().max(80).optional(),
    /** Has free time today or tomorrow. */
    soon: flag,
    maxDistanceKm: z.coerce.number<number>().positive().max(100).optional(),
    maxPriceMinor: z.coerce.number<number>().int().positive().optional(),
    kidsAllowed: flag,
    parking: flag,
    sterileTools: flag,
    lat: z.coerce.number<number>().min(-90).max(90).optional(),
    lng: z.coerce.number<number>().min(-180).max(180).optional(),
    sort: z.enum(CATALOG_SORTS).default('rating'),
    offset: z.coerce.number<number>().int().min(0).default(0),
    limit: z.coerce.number<number>().int().min(1).max(50).default(20),
  })
  .refine((v) => (v.lat === undefined) === (v.lng === undefined), 'lat and lng go together')
  .refine(
    (v) => v.lat !== undefined || (v.sort !== 'distance' && v.maxDistanceKm === undefined),
    'distance needs lat and lng',
  );
export type CatalogQuery = z.input<typeof catalogQuery>;

export const catalogResponse = z.object({ today: localDate, total: z.int(), items: z.array(masterCard) });
export type CatalogResponse = z.infer<typeof catalogResponse>;

export const masterProfile = masterCard.extend({
  today: localDate,
  about: z.string(),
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
  serviceId: z.uuid(),
  /** When moving a booking, its own time counts as free. Requires auth. */
  rescheduleBookingId: z.uuid().optional(),
});
export const availabilityResponse = z.object({
  today: localDate,
  days: z.array(z.object({ date: localDate, isWorkingDay: z.boolean(), slots: z.array(slot) })),
});
export type AvailabilityResponse = z.infer<typeof availabilityResponse>;

export const favoritesResponse = z.object({ today: localDate, items: z.array(masterCard) });
