import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from './harness';

describe('cities', () => {
	let h: Harness;
	beforeAll(async () => {
		h = await createHarness();
	});
	afterAll(() => h.close());

	it('finds a city in a country without accents', async () => {
		const { body } = await h.call('GET', '/cities?country=ME&q=niksic');
		expect(body.items[0].name).toBe('Nikšić');
	});

	it('stores a chosen city once, with its time zone and currency', async () => {
		const found = (await h.call('GET', '/cities?country=JP&q=osaka')).body.items[0];
		const first = (await h.call('POST', '/cities', undefined, { geonameId: found.geonameId })).body;
		const again = (await h.call('POST', '/cities', undefined, { geonameId: found.geonameId })).body;
		expect(first).toMatchObject({ countryCode: 'JP', timezone: 'Asia/Tokyo', currency: 'JPY' });
		expect(again.id).toBe(first.id);
	});

	it('finds the city next to a position', async () => {
		const { body } = await h.call('POST', '/cities', undefined, { lat: 42.29, lng: 18.84 });
		expect(body.name).toBe('Budva');
	});

	it.each([
		['RU', 'моск', 'Москва'],
		['JP', '東京', '東京'],
		['GR', 'Αθήνα', 'Αθήνα'],
		['EG', 'القاهرة', 'القاهرة'],
		['IN', 'मुंबई', 'मुंबई'],
		['KR', '서울', '서울'],
	])('finds a city of %s written as %s', async (country, text, expected) => {
		const { body } = await h.call('GET', `/cities?country=${country}&q=${encodeURIComponent(text)}`);
		expect(body.items[0].localName).toBe(expected);
	});
});
