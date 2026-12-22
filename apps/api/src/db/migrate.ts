import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { sql } from 'kysely';
import { type Migration, Migrator } from 'kysely/migration';
import type { Db } from './index';

// Both src/db and the bundled dist/cli sit two levels below apps/api.
const MIGRATIONS_DIR = fileURLToPath(new URL('../../migrations/', import.meta.url));

/** Applies the plain .sql files in name order. Each one runs once, inside a transaction. */
export async function migrateToLatest(db: Db): Promise<string[]> {
  const migrator = new Migrator({
    db,
    provider: {
      async getMigrations() {
        const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
        const migrations: Record<string, Migration> = {};
        for (const file of files) {
          const text = await readFile(MIGRATIONS_DIR + file, 'utf8');
          migrations[file.replace('.sql', '')] = {
            up: async (trx) => void (await sql.raw(text).execute(trx)),
          };
        }
        return migrations;
      },
    },
  });
  const { error, results } = await migrator.migrateToLatest();
  if (error) throw new Error('Migration failed', { cause: error });
  return (results ?? []).map((r) => r.migrationName);
}
