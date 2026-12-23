/**
 * Stands in for the administrator page until it is built.
 *   npm run master:status -w @beauty/api                          lists what waits for a check
 *   npm run master:status -w @beauty/api -- <slug> published      publishes, rejects or hides a profile
 *   npm run master:status -w @beauty/api -- <slug> documents ok   accepts (ok) or rejects (no) documents
 */
import path from 'node:path';
import { masterStatus } from '@beauty/contract';
import { createDb } from '../db';
import { loadEnv } from '../env';

const env = loadEnv();
const db = createDb(env.DATABASE_URL, 1);
const [slug, action, answer] = process.argv.slice(2);
if (!slug) {
  console.log('Profiles');
  console.table(
    await db
      .selectFrom('masters')
      .select(['slug', 'name', 'address'])
      .where('status', '=', 'review')
      .execute(),
  );
  const documents = await db
    .selectFrom('master_documents as d')
    .innerJoin('masters as m', 'm.id', 'd.master_id')
    .select(['m.slug', 'm.name', 'd.kind', 'd.file_key', 'd.extension'])
    .where('m.documents_status', '=', 'review')
    .execute();
  console.log('Documents');
  console.table(
    documents.map(({ file_key, extension, ...d }) => ({
      ...d,
      file:
        env.FILE_STORAGE === 'database'
          ? `stored_files: documents/${file_key}.${extension}`
          : path.join(env.DOCUMENT_DIR, `${file_key}.${extension}`),
    })),
  );
  console.log('Complaints');
  console.table(
    await db
      .selectFrom('complaints')
      .selectAll()
      .where('resolved_at', 'is', null)
      .orderBy('created_at')
      .execute(),
  );
} else {
  let update = db.updateTable('masters').where('slug', '=', slug);
  if (action === 'documents') {
    if (answer !== 'ok' && answer !== 'no') throw new Error('Say "ok" or "no"');
    update = update
      .set({ documents_status: answer === 'ok' ? 'verified' : 'rejected' })
      .where('documents_status', '=', 'review');
  } else {
    update = update.set({ status: masterStatus.exclude(['draft', 'review']).parse(action) });
  }
  const { numUpdatedRows } = await update.executeTakeFirst();
  console.log(numUpdatedRows ? 'Saved' : 'Nothing to change');
}
await db.destroy();
