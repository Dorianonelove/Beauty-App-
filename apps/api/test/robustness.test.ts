import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from './harness';

const NOWHERE = '00000000-0000-4000-8000-000000000000';

describe('unexpected requests', () => {
	let h: Harness;
	beforeAll(async () => {
		h = await createHarness();
	});
	afterAll(() => h.close());

	it('answers about an unknown city without failing', async () => {
		expect((await h.call('GET', `/cities/${NOWHERE}`)).status).toBe(404);
		expect((await h.call('GET', `/masters?cityId=${NOWHERE}`)).status).toBe(404);
		expect((await h.call('GET', `/cities/${h.cityId}`)).status).toBe(200);
	});

	it('refuses a damaged feed cursor', async () => {
		const cursor = `2026-01-01T00:00:00Z_${'-'.repeat(36)}`;
		const res = await h.call('GET', `/feed?cityId=${h.cityId}&cursor=${cursor}`);
		expect(res.status).toBe(400);
	});

	it('takes odd search text as text', async () => {
		for (const q of ['%', '\\', '(.*', '--', '🙂']) {
			const res = await h.call('GET', `/cities?country=DE&q=${encodeURIComponent(q)}`);
			expect(res.status).toBe(200);
		}
		expect((await h.call('GET', '/cities?country=ZZ')).body.items).toEqual([]);
		expect((await h.call('POST', '/cities', undefined, { geonameId: 999999999 })).status).toBe(404);
		expect((await h.call('POST', '/cities', undefined, { lat: -55, lng: -130 })).status).toBe(404);
	});

	it('names the biggest cities in the language of the app', async () => {
		const { body } = await h.call('GET', '/cities?country=JP&lang=ru');
		expect(body.items[0]).toMatchObject({ name: 'Tokyo', appName: 'Токио' });
	});

	it('finds a name by its script where no tagged one is kept', async () => {
		const { body } = await h.call('GET', '/cities?country=KR&lang=ru');
		expect(body.items[1].name).toBe('Busan');
		expect(body.items[1].appName).toMatch(/^[БП]усан$/);
	});

	it('tells browsers not to guess types or frame the site', async () => {
		const res = await h.app.inject({ method: 'GET', url: '/health' });
		expect(res.headers).toMatchObject({
			'x-content-type-options': 'nosniff',
			'x-frame-options': 'DENY',
		});
	});
});
