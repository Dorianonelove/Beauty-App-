import { createDb } from '../db';
import { migrateToLatest } from '../db/migrate';
import { loadEnv } from '../env';

const db = createDb(loadEnv().DATABASE_URL, 1);
const applied = await migrateToLatest(db);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date');
await db.destroy();
