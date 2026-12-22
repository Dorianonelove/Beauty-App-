import type { Photo } from '@beauty/contract';
import type { Db } from '../db';

export const toPhoto = (w: { photo_key: string; width: number; height: number }): Photo => ({
  large: `/v1/photos/${w.photo_key}/large`,
  small: `/v1/photos/${w.photo_key}/small`,
  width: w.width,
  height: w.height,
});

/** The latest visible photo of each master. */
export async function loadCovers(db: Db, masterIds: string[]): Promise<Map<string, Photo>> {
  if (masterIds.length === 0) return new Map();
  const rows = await db
    .selectFrom('works')
    .distinctOn('master_id')
    .select(['master_id', 'photo_key', 'width', 'height'])
    .where('master_id', 'in', masterIds)
    .where('hidden_at', 'is', null)
    .orderBy('master_id')
    .orderBy('created_at', 'desc')
    .execute();
  return new Map(rows.map((r) => [r.master_id, toPhoto(r)]));
}
