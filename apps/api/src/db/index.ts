import { Kysely, PostgresDialect, type Transaction } from 'kysely';
import pg from 'pg';
import type { Database } from './types';

export type Db = Kysely<Database>;
export type Tx = Transaction<Database>;

// Calendar dates stay plain text, and bigint ids are far below the limit of a JavaScript number.
const types = new pg.TypeOverrides();
types.setTypeParser(pg.types.builtins.DATE, (value) => value);
types.setTypeParser(pg.types.builtins.INT8, Number);

export function createDb(connectionString: string, maxConnections = 10): Db {
  const pool = new pg.Pool({ connectionString, max: maxConnections, types });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
