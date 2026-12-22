import type { Reliability } from '@beauty/contract';
import { sql } from 'kysely';
import type { Db } from '../db';
import { reliabilityOf } from '../domain/reliability';
import { getSettings } from './settings';

/**
 * A disputed no-show does not count until the administrator decides that the mark stands.
 * Every requested user gets an entry.
 */
export async function reliabilityByUser(db: Db, userIds: string[]): Promise<Map<string, Reliability>> {
  if (userIds.length === 0) return new Map();
  const { rules } = await getSettings(db);
  const count = (condition: ReturnType<typeof sql<boolean>>) =>
    sql<number>`(count(*) filter (where ${condition}))::int`;
  const rows = await db
    .selectFrom('bookings as b')
    .leftJoin('visit_marks as m', 'm.booking_id', 'b.id')
    .select([
      'b.client_id',
      count(sql<boolean>`m.outcome = 'on_time'`).as('onTime'),
      count(sql<boolean>`m.outcome = 'late'`).as('late'),
      count(sql<boolean>`m.outcome = 'no_show' and (m.disputed_at is null or m.mark_upheld)`).as('noShows'),
      count(sql<boolean>`b.status = 'cancelled_by_client' and b.late_cancel`).as('lateCancels'),
    ])
    .where('b.client_id', 'in', userIds)
    .groupBy('b.client_id')
    .execute();
  const found = new Map(rows.map((r) => [r.client_id, r]));
  const none = { onTime: 0, late: 0, noShows: 0, lateCancels: 0 };
  return new Map(userIds.map((id) => [id, reliabilityOf(found.get(id) ?? none, rules.noShowWarningCount)]));
}
