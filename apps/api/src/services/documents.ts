import { randomUUID } from 'node:crypto';
import { DOCUMENT_KINDS, type DocumentKind } from '@beauty/contract';
import type { Context } from '../context';
import type { MasterRow } from '../db/types';
import { documentType } from '../documents';
import { AppError } from '../errors';
import { lockCalendar } from './bookings';

/** A new file always goes through the check again, even if the previous one had passed. */
export async function uploadDocument(ctx: Context, master: MasterRow, kind: DocumentKind, file: Buffer) {
  const extension = documentType(file);
  if (!extension) throw new AppError('document_invalid');
  const key = randomUUID();
  const name = `${key}.${extension}`;
  // The file first: a row must never point to a missing document.
  await ctx.documents.save(name, file);
  try {
    const replaced = await ctx.db.transaction().execute(async (tx) => {
      await lockCalendar(tx, master.id);
      const old = await tx
        .selectFrom('master_documents')
        .selectAll()
        .where('master_id', '=', master.id)
        .execute();
      const row = { file_key: key, extension, uploaded_at: ctx.now() };
      await tx
        .insertInto('master_documents')
        .values({ ...row, master_id: master.id, kind })
        .onConflict((oc) => oc.columns(['master_id', 'kind']).doUpdateSet(row))
        .execute();
      const have = new Set([...old.map((d) => d.kind), kind]);
      await tx
        .updateTable('masters')
        .set({ documents_status: DOCUMENT_KINDS.every((k) => have.has(k)) ? 'review' : 'none' })
        .where('id', '=', master.id)
        .execute();
      return old.find((d) => d.kind === kind);
    });
    if (replaced) await ctx.documents.remove(`${replaced.file_key}.${replaced.extension}`);
  } catch (error) {
    await ctx.documents.remove(name);
    throw error;
  }
}
