import {
  CATEGORY_NAMES,
  type CatalogResponse,
  type catalogQuery,
  type CategoryCode,
  type MasterCard,
  type MasterProfile,
  type Review,
  type Service,
} from '@beauty/contract';
import { sql } from 'kysely';
import type { z } from 'zod';
import type { Context } from '../context';
import type { Db } from '../db';
import type { ServiceRow } from '../db/types';
import { addDays, toLocalDate } from '../domain/time';
import { AppError } from '../errors';
import { nextSlots } from './availability';
import { loadCovers } from './photo-links';
import { getSettings } from './settings';

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

export const toService = (s: ServiceRow): Service => ({
  id: s.id,
  category: s.category,
  title: s.title,
  priceMinor: s.price_minor,
  currency: s.currency,
  durationMin: s.duration_min,
});

/** Only checked masters whose owner is neither blocked nor deleted are ever visible to clients. */
export const publishedMasters = (db: Db) =>
  db
    .selectFrom('masters')
    .innerJoin('cities', 'cities.id', 'masters.city_id')
    .innerJoin('users', 'users.id', 'masters.user_id')
    .selectAll('masters')
    .select(['cities.timezone', 'cities.currency'])
    .where('masters.status', '=', 'published')
    .where('users.blocked_at', 'is', null)
    .where('users.deleted_at', 'is', null);

type PublishedMaster = Awaited<ReturnType<ReturnType<typeof publishedMasters>['execute']>>[number];
interface Point {
  lat: number;
  lng: number;
}

/**
 * Many masters work from home. Their coordinates are rounded to about 100 m before any distance is
 * computed, so the exact address cannot be worked out by asking from several points.
 */
function distanceKm(
  from: Point | undefined,
  master: { lat: number | null; lng: number | null },
): number | null {
  if (!from || master.lat === null || master.lng === null) return null;
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const lat = rad(Number(master.lat.toFixed(3)));
  const lng = rad(Number(master.lng.toFixed(3)));
  const h =
    Math.sin((lat - rad(from.lat)) / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(lat) * Math.sin((lng - rad(from.lng)) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 10) / 10;
}

async function loadServices(db: Db, masterIds: string[]): Promise<Map<string, ServiceRow[]>> {
  const result = new Map<string, ServiceRow[]>(masterIds.map((id) => [id, []]));
  if (masterIds.length === 0) return result;
  const rows = await db
    .selectFrom('services')
    .selectAll()
    .where('master_id', 'in', masterIds)
    .where('archived_at', 'is', null)
    .orderBy('created_at')
    .execute();
  for (const r of rows) result.get(r.master_id)!.push(r);
  return result;
}

interface Scores {
  count: number;
  quality: number;
  cleanliness: number;
  punctuality: number;
}

export async function loadScores(db: Db, masterIds: string[]): Promise<Map<string, Scores>> {
  if (masterIds.length === 0) return new Map();
  const rows = await db
    .selectFrom('reviews')
    .select([
      'master_id',
      sql<number>`count(*)::int`.as('count'),
      sql<number>`avg(quality)::float8`.as('quality'),
      sql<number>`avg(cleanliness)::float8`.as('cleanliness'),
      sql<number>`avg(punctuality)::float8`.as('punctuality'),
    ])
    .where('master_id', 'in', masterIds)
    .where('hidden_at', 'is', null)
    .groupBy('master_id')
    .execute();
  return new Map(rows.map((r) => [r.master_id, r]));
}

export const averageScore = (s: Scores | undefined) =>
  s ? (s.quality + s.cleanliness + s.punctuality) / 3 : null;

interface CardOptions {
  category?: CategoryCode | undefined;
  from?: Point | undefined;
}

/** Masters without a matching active service cannot be booked, so they get no card. */
async function buildCards(
  ctx: Context,
  masters: PublishedMaster[],
  { category, from }: CardOptions = {},
): Promise<{ card: MasterCard; services: ServiceRow[] }[]> {
  const { db } = ctx;
  const ids = masters.map((m) => m.id);
  const [services, covers, scores, { rules }] = await Promise.all([
    loadServices(db, ids),
    loadCovers(db, ids),
    loadScores(db, ids),
    getSettings(db),
  ]);
  const relevant = new Map(
    masters.map((m) => [m.id, services.get(m.id)!.filter((s) => !category || s.category === category)]),
  );
  const bookable = masters.filter((m) => relevant.get(m.id)!.length > 0);

  const slots = new Map<string, MasterCard['nextSlot']>();
  for (const zone of new Set(bookable.map((m) => m.timezone))) {
    const group = bookable
      .filter((m) => m.timezone === zone)
      .map((m) => ({ id: m.id, durationMin: Math.min(...relevant.get(m.id)!.map((s) => s.duration_min)) }));
    for (const [id, slot] of await nextSlots(db, group, { zone, rules, now: ctx.now() })) slots.set(id, slot);
  }

  return bookable.map((m) => {
    const own = services.get(m.id)!;
    const score = scores.get(m.id);
    return {
      services: own,
      card: {
        id: m.id,
        slug: m.slug,
        name: m.name,
        categories: [...new Set(own.map((s) => s.category))],
        district: m.district,
        rating: averageScore(score),
        reviewCount: score?.count ?? 0,
        distanceKm: distanceKm(from, m),
        priceFromMinor: Math.min(...relevant.get(m.id)!.map((s) => s.price_minor)),
        currency: m.currency,
        kidsAllowed: m.kids_allowed,
        parking: m.parking,
        sterileTools: m.sterile_tools,
        nextSlot: slots.get(m.id) ?? null,
        cover: covers.get(m.id) ?? null,
      },
    };
  });
}

const SORTS: Record<z.output<typeof catalogQuery>['sort'], (a: MasterCard, b: MasterCard) => number> = {
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviewCount - a.reviewCount,
  distance: (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) || 0,
  price: (a, b) => a.priceFromMinor - b.priceFromMinor,
};

/**
 * Loads one city and filters in memory: "free soon" depends on the computed calendar, not on a
 * column. That is a few hundred rows at launch; see the README before growing past ~2000 masters.
 */
export async function searchCatalog(
  ctx: Context,
  q: z.output<typeof catalogQuery>,
): Promise<CatalogResponse> {
  const city = await ctx.db
    .selectFrom('cities')
    .select('timezone')
    .where('id', '=', q.cityId)
    .where('is_active', '=', true)
    .executeTakeFirst();
  if (!city) throw new AppError('not_found');
  const today = toLocalDate(ctx.now(), city.timezone);
  const tomorrow = addDays(today, 1);

  let query = publishedMasters(ctx.db).where('masters.city_id', '=', q.cityId);
  if (q.kidsAllowed) query = query.where('masters.kids_allowed', '=', true);
  if (q.parking) query = query.where('masters.parking', '=', true);
  if (q.sterileTools) query = query.where('masters.sterile_tools', '=', true);

  const from = q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : undefined;
  const needle = q.q?.toLowerCase();
  const found = (await buildCards(ctx, await query.execute(), { category: q.category, from }))
    .filter(({ card, services }) => {
      if (needle) {
        const text = [
          card.name,
          ...card.categories.map((c) => CATEGORY_NAMES[c]),
          ...services.map((s) => s.title),
        ];
        if (!text.join('\n').toLowerCase().includes(needle)) return false;
      }
      if (q.soon && !(card.nextSlot && card.nextSlot.date <= tomorrow)) return false;
      if (q.maxDistanceKm && !(card.distanceKm !== null && card.distanceKm <= q.maxDistanceKm)) return false;
      return !(q.maxPriceMinor && card.priceFromMinor > q.maxPriceMinor);
    })
    .map((x) => x.card)
    // The id makes the order stable between pages.
    .sort((a, b) => SORTS[q.sort](a, b) || a.id.localeCompare(b.id));
  return { today, total: found.length, items: found.slice(q.offset, q.offset + q.limit) };
}

export async function findPublished(db: Db, ref: string): Promise<PublishedMaster> {
  const master = await publishedMasters(db)
    .where(UUID.test(ref) ? 'masters.id' : 'masters.slug', '=', ref)
    .executeTakeFirst();
  if (!master) throw new AppError('not_found');
  return master;
}

export async function getMasterProfile(ctx: Context, ref: string): Promise<MasterProfile> {
  const master = await findPublished(ctx.db, ref);
  const [found] = await buildCards(ctx, [master]);
  if (!found) throw new AppError('not_found');
  const scores = (await loadScores(ctx.db, [master.id])).get(master.id);
  return {
    ...found.card,
    today: toLocalDate(ctx.now(), master.timezone),
    about: master.about,
    services: found.services.map(toService),
    scores: scores
      ? { quality: scores.quality, cleanliness: scores.cleanliness, punctuality: scores.punctuality }
      : null,
  };
}

export async function listReviews(ctx: Context, ref: string, page: { offset: number; limit: number }) {
  const master = await findPublished(ctx.db, ref);
  const visible = ctx.db
    .selectFrom('reviews')
    .innerJoin('users', 'users.id', 'reviews.author_id')
    .where('reviews.master_id', '=', master.id)
    .where('reviews.hidden_at', 'is', null);
  const { total } = await visible.select(sql<number>`count(*)::int`.as('total')).executeTakeFirstOrThrow();
  const rows = await visible
    .selectAll('reviews')
    .select('users.name as author_name')
    .orderBy('reviews.created_at', 'desc')
    .orderBy('reviews.id')
    .offset(page.offset)
    .limit(page.limit)
    .execute();
  const items = rows.map((r): Review => ({
    id: r.id,
    authorName: r.author_name?.split(' ')[0] ?? 'Аккаунт удалён',
    quality: r.quality,
    cleanliness: r.cleanliness,
    punctuality: r.punctuality,
    text: r.body,
    reply: r.reply,
    date: toLocalDate(r.created_at, master.timezone),
  }));
  return { total, items };
}

export async function listFavorites(ctx: Context, userId: string) {
  const masters = await publishedMasters(ctx.db)
    .innerJoin('favorites', 'favorites.master_id', 'masters.id')
    .where('favorites.user_id', '=', userId)
    .orderBy('favorites.created_at', 'desc')
    .execute();
  const zone = masters[0]?.timezone ?? 'UTC';
  return { today: toLocalDate(ctx.now(), zone), items: (await buildCards(ctx, masters)).map((x) => x.card) };
}

export async function setFavorite(ctx: Context, userId: string, ref: string, on: boolean): Promise<void> {
  if (!on) {
    await ctx.db.deleteFrom('favorites').where('user_id', '=', userId).where('master_id', '=', ref).execute();
    return;
  }
  const master = await findPublished(ctx.db, ref);
  await ctx.db
    .insertInto('favorites')
    .values({ user_id: userId, master_id: master.id })
    .onConflict((oc) => oc.doNothing())
    .execute();
}
