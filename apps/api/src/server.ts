import { buildApp } from './app';
import { createDb } from './db';
import { privateStorage } from './documents';
import { loadEnv } from './env';
import { diskStorage } from './photos';
import { runMaintenance } from './services/maintenance';
import { createSmsSender } from './sms';

const env = loadEnv();
const db = createDb(env.DATABASE_URL);
const ctx = {
  db,
  sms: createSmsSender(env.NODE_ENV),
  photos: diskStorage(env.PHOTO_DIR),
  documents: privateStorage(env.DOCUMENT_DIR),
  now: () => new Date(),
  codeSecret: env.CODE_SECRET,
};
const app = await buildApp(ctx, {
  webOrigins: env.WEB_ORIGINS.split(','),
  trustProxy: env.TRUST_PROXY,
  logger: true,
  rateLimitMax: 300,
});

const maintenance = setInterval(() => {
  runMaintenance(ctx).catch((error: unknown) => app.log.error(error, 'maintenance failed'));
}, 60_000);

async function shutdown() {
  clearInterval(maintenance);
  await app.close();
  await db.destroy();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);

await app.listen({ port: env.PORT, host: '0.0.0.0' });
