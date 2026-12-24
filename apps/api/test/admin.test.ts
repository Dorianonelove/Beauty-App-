import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app';
import { createHarness, type Harness } from './harness';

const TOKEN = 'a'.repeat(40);

describe('administrator', () => {
	let h: Harness;
	let app: Awaited<ReturnType<typeof buildApp>>;
	const admin = (url: string, payload?: object, token = TOKEN) =>
		app.inject({
			method: payload ? 'POST' : 'GET',
			url,
			headers: { authorization: `Bearer ${token}` },
			...(payload ? { payload } : {}),
		});

	beforeAll(async () => {
		h = await createHarness();
		app = await buildApp(
			{ ...h.ctx, adminToken: TOKEN },
			{ webOrigins: [], trustProxy: false, logger: false, rateLimitMax: 1000 },
		);
	});
	afterAll(async () => {
		await app.close();
		await h.close();
	});

	it('does not exist without a token in the settings', async () => {
		expect((await h.app.inject({ method: 'GET', url: '/admin' })).statusCode).toBe(404);
		expect((await h.app.inject({ method: 'GET', url: '/v1/admin/queue' })).statusCode).toBe(404);
	});

	it('refuses a wrong token and a signed-in user', async () => {
		expect((await admin('/v1/admin/queue', undefined, 'b'.repeat(40))).statusCode).toBe(401);
		const { token: user } = await h.signIn();
		expect((await admin('/v1/admin/queue', undefined, user)).statusCode).toBe(401);
	});

	it('publishes and hides a profile that was sent for review', async () => {
		const master = await h.createMaster();
		await h.db.updateTable('masters').set({ status: 'review' }).where('id', '=', master.id).execute();
		const queue = (await admin('/v1/admin/queue')).json();
		expect(queue.masters.map((m: { id: string }) => m.id)).toContain(master.id);
		expect(
			(await admin(`/v1/admin/masters/${master.id}/status`, { status: 'published' })).statusCode,
		).toBe(200);
		expect((await h.call('GET', `/masters/${master.id}`)).status).toBe(200);
		await admin(`/v1/admin/masters/${master.id}/status`, { status: 'hidden' });
		expect((await h.call('GET', `/masters/${master.id}`)).status).toBe(404);
	});
});
