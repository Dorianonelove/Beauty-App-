import { randomUUID } from 'node:crypto';
import { type feedQuery, type FeedResponse, MAX_PHOTOS, type NewWorkBody, type Work } from '@beauty/contract';
import { sql } from 'kysely';
import type { z } from 'zod';
import type { Context } from '../context';
import type { Db } from '../db';
import type { UserRow } from '../db/types';
import { toLocalDate } from '../domain/time';
import { AppError } from '../errors';
import { type PhotoSize, processPhoto } from '../photos';
import { lockCalendar } from './bookings';
import { averageScore, documentsInOrder, findPublished, loadScores } from './catalog';
import { toPhoto } from './photo-links';

export async function countPhotos(db: Db, masterId: string): Promise<number> {
  const { count } = await db
    .selectFrom('works')
    .select(sql<number>`count(*)::int`.as('count'))
    .where('master_id', '=', masterId)
    .where('hidden_at', 'is', null)
    .executeTakeFirstOrThrow();
  return count;
}

const allWorks = (db: Db) =>
  db
    .selectFrom('works as w')
    .innerJoin('masters', 'masters.id', 'w.master_id')
    .innerJoin('cities as c', 'c.id', 'masters.city_id')
    .innerJoin('users as u', 'u.id', 'masters.user_id')
    .selectAll('w')
    .select(['masters.name', 'masters.address', 'c.timezone', 'c.currency'])
    .where('w.hidden_at', 'is', null);

/** Photos of unchecked, hidden or blocked masters never reach clients. */
const visibleWorks = (db: Db) =>
  allWorks(db)
    .where('masters.status', '=', 'published')
    .where('u.blocked_at', 'is', null)
    .where('u.deleted_at', 'is', null)
    .where(documentsInOrder);

type WorkRow = Awaited<ReturnType<ReturnType<typeof allWorks>['execute']>>[number];

async function toWorks(db: Db, rows: WorkRow[], viewerId: string | undefined): Promise<Work[]> {
  if (rows.length === 0) return [];
  const masterIds = [...new Set(rows.map((r) => r.master_id))];
  const ids = rows.map((r) => r.id);
  const [scores, prices, likes, favorites] = await Promise.all([
    loadScores(db, masterIds),
    db
      .selectFrom('services')
      .select(['master_id', sql<number>`min(price_minor)::int`.as('price')])
      .where('master_id', 'in', masterIds)
      .where('archived_at', 'is', null)
      .groupBy('master_id')
      .execute(),
    db
      .selectFrom('work_likes')
      .select([
        'work_id',
        sql<number>`count(*)::int`.as('count'),
        sql<boolean>`coalesce(bool_or(user_id = ${viewerId ?? null}::uuid), false)`.as('liked'),
      ])
      .where('work_id', 'in', ids)
      .groupBy('work_id')
      .execute(),
    viewerId
      ? db
          .selectFrom('work_favorites')
          .select('work_id')
          .where('user_id', '=', viewerId)
          .where('work_id', 'in', ids)
          .execute()
      : [],
  ]);
  const priceOf = new Map(prices.map((p) => [p.master_id, p.price]));
  const saved = new Set(favorites.map((f) => f.work_id));
  const likesOf = new Map(likes.map((l) => [l.work_id, l]));
  return rows.map((r) => ({
    id: r.id,
    photo: toPhoto(r),
    category: r.category,
    tags: r.tags,
    caption: r.caption,
    date: toLocalDate(r.created_at, r.timezone),
    likes: likesOf.get(r.id)?.count ?? 0,
    liked: likesOf.get(r.id)?.liked ?? false,
    saved: saved.has(r.id),
    master: {
      id: r.master_id,
      name: r.name,
      address: r.address,
      rating: averageScore(scores.get(r.master_id)),
      priceFromMinor: priceOf.get(r.master_id) ?? null,
      currency: r.currency,
    },
  }));
}

const encodeCursor = (r: WorkRow) => `${r.created_at.toISOString()}_${r.id}`;
function decodeCursor(cursor: string): { at: Date; id: string } {
  const [time = '', id = ''] = cursor.split('_');
  const at = new Date(time);
  if (Number.isNaN(+at) || !/^[\da-f-]{36}$/.test(id)) throw new AppError('validation', 'Bad cursor');
  return { at, id };
}

/** Newest first. The cursor keeps pages stable while new photos keep arriving on top. */
export async function getFeed(
  ctx: Context,
  q: z.output<typeof feedQuery>,
  viewerId: string | undefined,
): Promise<FeedResponse> {
  let query = visibleWorks(ctx.db)
    .where('masters.city_id', '=', q.cityId)
    .orderBy('w.created_at', 'desc')
    .orderBy('w.id', 'desc')
    .limit(q.limit + 1);
  if (q.category) query = query.where('w.category', '=', q.category);
  if (q.cursor) {
    const { at, id } = decodeCursor(q.cursor);
    query = query.where(sql<boolean>`(w.created_at, w.id) < (${at}::timestamptz, ${id}::uuid)`);
  }
  const rows = await query.execute();
  const page = rows.slice(0, q.limit);
  return {
    items: await toWorks(ctx.db, page, viewerId),
    nextCursor: rows.length > q.limit ? encodeCursor(page.at(-1)!) : null,
  };
}

export async function getMasterWorks(ctx: Context, ref: string, viewerId: string | undefined) {
  const master = await findPublished(ctx.db, ref);
  const rows = await visibleWorks(ctx.db)
    .where('w.master_id', '=', master.id)
    .orderBy('w.created_at', 'desc')
    .execute();
  return { items: await toWorks(ctx.db, rows, viewerId) };
}

/**
 * The chosen work first, then one work per master from the same city and category
 * that shares a tag, the closest match and the better rated master on top.
 */
export async function getSimilarWorks(ctx: Context, workId: string, viewerId: string | undefined) {
  const { db } = ctx;
  const original = await visibleWorks(db)
    .select('masters.city_id')
    .where('w.id', '=', workId)
    .executeTakeFirst();
  if (!original) throw new AppError('not_found');
  const candidates = await visibleWorks(db)
    .where('masters.city_id', '=', original.city_id)
    .where('w.category', '=', original.category)
    .where('w.master_id', '!=', original.master_id)
    .where(sql<boolean>`w.tags && ${original.tags}::text[]`)
    .orderBy('w.created_at', 'desc')
    .limit(500)
    .execute();
  const shared = (r: WorkRow) => r.tags.filter((t) => original.tags.includes(t)).length;
  const best = new Map<string, WorkRow>();
  for (const row of candidates) {
    const current = best.get(row.master_id);
    if (!current || shared(row) > shared(current)) best.set(row.master_id, row);
  }
  const matches = [...best.values()];
  const rating = await loadScores(
    db,
    matches.map((r) => r.master_id),
  );
  const score = (r: WorkRow) => averageScore(rating.get(r.master_id)) ?? 0;
  matches.sort((a, b) => shared(b) - shared(a) || score(b) - score(a));
  return { items: await toWorks(db, [original, ...matches.slice(0, 30)], viewerId) };
}

export async function setLike(ctx: Context, userId: string, workId: string, on: boolean): Promise<void> {
  if (!on) {
    await ctx.db
      .deleteFrom('work_likes')
      .where('work_id', '=', workId)
      .where('user_id', '=', userId)
      .execute();
    return;
  }
  const work = await visibleWorks(ctx.db).where('w.id', '=', workId).executeTakeFirst();
  if (!work) throw new AppError('not_found');
  await ctx.db
    .insertInto('work_likes')
    .values({ work_id: workId, user_id: userId })
    .onConflict((oc) => oc.doNothing())
    .execute();
}

export async function listFavoriteWorks(ctx: Context, userId: string) {
  const rows = await visibleWorks(ctx.db)
    .innerJoin('work_favorites as f', 'f.work_id', 'w.id')
    .where('f.user_id', '=', userId)
    .orderBy('f.created_at', 'desc')
    .execute();
  return { items: await toWorks(ctx.db, rows, userId) };
}

export async function setFavoriteWork(ctx: Context, userId: string, workId: string, on: boolean) {
  if (!on) {
    await ctx.db
      .deleteFrom('work_favorites')
      .where('work_id', '=', workId)
      .where('user_id', '=', userId)
      .execute();
    return;
  }
  const work = await visibleWorks(ctx.db).where('w.id', '=', workId).executeTakeFirst();
  if (!work) throw new AppError('not_found');
  await ctx.db
    .insertInto('work_favorites')
    .values({ work_id: workId, user_id: userId, created_at: ctx.now() })
    .onConflict((oc) => oc.doNothing())
    .execute();
}

/** The file of a photo hidden by moderation or removed by the master is no longer served. */
export async function readPhoto(ctx: Context, key: string, size: PhotoSize): Promise<Buffer> {
  const known = await ctx.db
    .selectFrom('works')
    .select('id')
    .where('photo_key', '=', key)
    .where('hidden_at', 'is', null)
    .executeTakeFirst();
  const file = known ? await ctx.photos.read(key, size) : null;
  if (!file) throw new AppError('not_found');
  return file;
}

/* ---------- Master's own wall ---------- */

export async function listOwnWorks(ctx: Context, masterId: string, viewer: UserRow) {
  const rows = await allWorks(ctx.db)
    .where('w.master_id', '=', masterId)
    .orderBy('w.created_at', 'desc')
    .execute();
  return { items: await toWorks(ctx.db, rows, viewer.id) };
}

export async function addWork(ctx: Context, masterId: string, input: NewWorkBody): Promise<void> {
  const photo = await processPhoto(Buffer.from(input.imageBase64, 'base64'));
  const key = randomUUID();
  // Files first: a row must never point to a missing photo.
  try {
    await Promise.all([
      ctx.photos.save(key, 'large', photo.large),
      ctx.photos.save(key, 'small', photo.small),
    ]);
    await ctx.db.transaction().execute(async (tx) => {
      await lockCalendar(tx, masterId);
      if ((await countPhotos(tx, masterId)) >= MAX_PHOTOS) throw new AppError('too_many_photos');
      await tx
        .insertInto('works')
        .values({
          master_id: masterId,
          photo_key: key,
          width: photo.width,
          height: photo.height,
          category: input.category,
          tags: input.tags,
          caption: input.caption,
          created_at: ctx.now(),
        })
        .execute();
    });
  } catch (error) {
    await ctx.photos.remove(key);
    throw error;
  }
}

export async function removeWork(ctx: Context, masterId: string, id: string): Promise<void> {
  const removed = await ctx.db
    .deleteFrom('works')
    .where('id', '=', id)
    .where('master_id', '=', masterId)
    .where('hidden_at', 'is', null) // a hidden photo stays as evidence for the complaint
    .returning('photo_key')
    .executeTakeFirst();
  if (!removed) throw new AppError('not_found');
  await ctx.photos.remove(removed.photo_key);
}
