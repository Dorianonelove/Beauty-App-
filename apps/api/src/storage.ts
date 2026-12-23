import type { Db } from './db';
import { type DocumentStorage, privateStorage } from './documents';
import type { Env } from './env';
import { diskStorage, type PhotoStorage } from './photos';

export interface Storage {
  photos: PhotoStorage;
  documents: DocumentStorage;
}

/**
 * Keeps files in the database. Slower and dearer than a disk, but some hosts wipe the disk on every
 * restart. No route reads a document, so sharing one table with photos does not expose it.
 */
export function databaseStorage(db: Db): Storage {
  async function save(name: string, content: Buffer) {
    await db
      .insertInto('stored_files')
      .values({ name, content })
      .onConflict((oc) => oc.column('name').doUpdateSet({ content }))
      .execute();
  }
  async function read(name: string) {
    const file = await db
      .selectFrom('stored_files')
      .select('content')
      .where('name', '=', name)
      .executeTakeFirst();
    return file?.content ?? null;
  }
  async function remove(...names: string[]) {
    await db.deleteFrom('stored_files').where('name', 'in', names).execute();
  }
  return {
    photos: {
      save: (key, size, jpeg) => save(`photos/${key}/${size}`, jpeg),
      read: (key, size) => read(`photos/${key}/${size}`),
      remove: (key) => remove(`photos/${key}/large`, `photos/${key}/small`),
    },
    documents: {
      save: (name, content) => save(`documents/${name}`, content),
      async read(name) {
        const content = await read(`documents/${name}`);
        if (!content) throw new Error(`No document ${name}`);
        return content;
      },
      remove: (name) => remove(`documents/${name}`),
    },
  };
}

export function createStorage(env: Env, db: Db): Storage {
  if (env.FILE_STORAGE === 'database') return databaseStorage(db);
  return { photos: diskStorage(env.PHOTO_DIR), documents: privateStorage(env.DOCUMENT_DIR) };
}
