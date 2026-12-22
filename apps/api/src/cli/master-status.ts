/**
 * Stands in for the administrator page until it is built.
 *   npm run master:status -w @beauty/api                       lists profiles waiting for review
 *   npm run master:status -w @beauty/api -- <slug> published   publishes, rejects or hides one
 */
import { masterStatus } from '@beauty/contract';
import { createDb } from '../db';
import { loadEnv } from '../env';

const db = createDb(loadEnv().DATABASE_URL, 1);
const [slug, status] = process.argv.slice(2);
if (!slug) {
  const waiting = await db
    .selectFrom('masters')
    .select(['slug', 'name', 'district'])
    .where('status', '=', 'review')
    .execute();
  console.table(waiting);
} else {
  const { numUpdatedRows } = await db
    .updateTable('masters')
    .set({ status: masterStatus.exclude(['draft', 'review']).parse(status) })
    .where('slug', '=', slug)
    .executeTakeFirst();
  console.log(numUpdatedRows ? 'Saved' : 'No such master');
}
await db.destroy();
