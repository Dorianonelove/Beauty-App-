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

	it('searches profiles of every status by name, address or telephone', async () => {
		const master = await h.createMaster();
		await h.db
			.updateTable('masters')
			.set({ name: 'Zorica Šćepanović', address: 'Jadranski put 7', contact_phone: '+38267123456' })
			.where('id', '=', master.id)
			.execute();
		const found = async (by: string, q: string) => {
			const queue = (await admin(`/v1/admin/queue?${new URLSearchParams({ by, q })}`)).json();
			return queue.masters.some((m: { id: string }) => m.id === master.id);
		};
		expect(await found('name', 'scepanovic zori')).toBe(true);
		expect(await found('address', 'jadranski')).toBe(true);
		expect(await found('phone', '067 123-456')).toBe(true);
		expect(await found('phone', 'abc')).toBe(false);
		expect(await found('name', '%')).toBe(false);
		expect(await found('address', 'zorica')).toBe(false);
	});

	it('serves the flags of the languages', async () => {
		const flag = await app.inject({ method: 'GET', url: '/admin/flags/uk' });
		expect(flag.headers['content-type']).toContain('image/svg+xml');
		expect((await app.inject({ method: 'GET', url: '/admin/flags/constructor' })).statusCode).toBe(404);
	});

	it('gives profiles ten at a time', async () => {
		for (let i = 0; i < 12; i++) {
			const master = await h.createMaster();
			await h.db
				.updateTable('masters')
				.set({ status: 'rejected' })
				.where('id', '=', master.id)
				.execute();
		}
		const page = async (number: number) =>
			(await admin(`/v1/admin/queue?status=rejected&page=${number}`)).json();
		const [first, second] = [await page(1), await page(2)];
		expect(first.mastersTotal).toBe(12);
		expect(first.masters).toHaveLength(10);
		expect(second.masters).toHaveLength(2);
		const ids = [...first.masters, ...second.masters].map((m: { id: string }) => m.id);
		expect(new Set(ids).size).toBe(12);
		expect((await admin('/v1/admin/queue?page=0')).statusCode).toBe(400);
	});
});
