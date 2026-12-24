import { buildApp } from './app';
import { createDb } from './db';
import { loadEnv } from './env';
import { warmUpCities } from './services/cities';
import { runMaintenance } from './services/maintenance';
import { expoPush } from './push';
import { deliverNotices } from './services/notifications';
import { createSmsSender } from './sms';
import { createStorage } from './storage';

const env = loadEnv();
const db = createDb(env.DATABASE_URL);
const ctx = {
	db,
	sms: createSmsSender(env),
	push: expoPush,
	...createStorage(env, db),
	now: () => new Date(),
	codeSecret: env.CODE_SECRET,
	adminToken: env.ADMIN_TOKEN,
	demoCode: env.DEMO_CODE,
};
const app = await buildApp(ctx, {
	webOrigins: env.WEB_ORIGINS.split(','),
	trustProxy: env.TRUST_PROXY,
	logger: true,
	rateLimitMax: 300,
	webDir: env.WEB_DIR,
});

if (env.DEMO_CODE) app.log.warn('Demonstration mode: one code signs in to any number');

const maintenance = setInterval(() => {
	runMaintenance(ctx).catch((error: unknown) => app.log.error(error, 'maintenance failed'));
}, 60_000);

const delivery = setInterval(() => {
	deliverNotices(ctx).catch((error: unknown) => app.log.error(error, 'push delivery failed'));
}, 5_000);

async function shutdown() {
	clearInterval(delivery);
	clearInterval(maintenance);
	await app.close();
	await db.destroy();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);

await app.listen({ port: env.PORT, host: '0.0.0.0' });
warmUpCities();
