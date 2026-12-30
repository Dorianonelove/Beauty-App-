import { afterAll, beforeAll, expect, it } from 'vitest';
import { at, createHarness, type Harness } from './harness';

let h: Harness;
let nails: Awaited<ReturnType<Harness['createMaster']>>;
let hair: typeof nails;

beforeAll(async () => {
	h = await createHarness();
	nails = await h.createMaster({
		name: 'Алина Соколова',
		settings: { parking: true, location: { lat: 55.79, lng: 49.12 } },
		services: [
			{ priceMinor: 190_000, durationMin: 90 },
			{ category: 'brows', title: 'Коррекция бровей', priceMinor: 80_000, durationMin: 30 },
		],
	});
	hair = await h.createMaster({
		name: 'Дарья Ким',
		settings: { kidsAllowed: true, location: { lat: 55.83, lng: 49.12 } },
		services: [{ category: 'hair', title: 'Стрижка с укладкой', priceMinor: 120_000, durationMin: 60 }],
		schedule: [{ weekday: 4, start: '10:00', end: '19:00' }],
	});
});
afterAll(() => h.close());

const search = async (query: string) => {
	const res = await h.call('GET', `/masters?cityId=${h.cityId}&${query}`);
	return { ...res, names: res.body.items?.map((m: any) => m.name.split(' ')[0]) };
};

it('filters by category, text, features, price and nearest free time', async () => {
	expect((await search('category=hair')).names).toEqual(['Дарья']);
	expect((await search(`q=${encodeURIComponent('СТРИЖКА')}`)).names).toEqual(['Дарья']);
	expect((await search(`q=${encodeURIComponent('маникюр')}`)).names).toEqual(['Алина']);
	expect((await search('parking=true')).names).toEqual(['Алина']);
	expect((await search('soon=true')).names).toEqual(['Алина']);
	expect((await search('maxPriceMinor=100000')).names).toEqual(['Алина']);
	expect((await search('category=nails&maxPriceMinor=100000')).names).toEqual([]);
	expect((await search('category=nails')).body.items[0].priceFromMinor).toBe(190_000);
});

it('sorts and pages', async () => {
	expect((await search('sort=price')).names).toEqual(['Алина', 'Дарья']);
	expect((await search('lat=55.83&lng=49.12&sort=distance')).names).toEqual(['Дарья', 'Алина']);
	const near = await search('lat=55.83&lng=49.12&maxDistanceKm=1');
	expect(near.names).toEqual(['Дарья']);
	expect((await search('sort=distance')).error).toBe('validation');
	const second = await search('sort=price&limit=1&offset=1');
	expect([second.names, second.body.total]).toEqual([['Дарья'], 2]);
});

it('shows the nearest free time in the master’s city', async () => {
	const card = (await search('category=hair')).body.items[0];
	expect(card.nextSlot).toEqual({
		startsAt: at('2026-06-04', '10:00'),
		date: '2026-06-04',
		time: '10:00',
		discountPercent: 0,
	});
});

it('finds a service by its name in another language', async () => {
	const terms = `&terms=${encodeURIComponent('Стрижка с укладкой')}`;
	expect((await search('q=haircut')).names).toEqual([]);
	expect((await search(`q=haircut${terms}`)).names).toEqual(['Дарья']);
});

it('names the service that fits the price range', async () => {
	const { body } = await search('minPriceMinor=100000&maxPriceMinor=150000');
	expect(body.items).toMatchObject([{ name: 'Дарья Ким', matchedService: { priceMinor: 120_000 } }]);
	expect((await search('minPriceMinor=85000&maxPriceMinor=100000')).names).toEqual([]);
	expect((await search('')).body.items[0].matchedService).toBeNull();
});

it('filters by the languages a master speaks', async () => {
	await h.db
		.updateTable('masters')
		.set({ languages: ['me', 'de'] })
		.where('id', '=', hair.id)
		.execute();
	expect((await search('languages=de')).names).toEqual(['Дарья']);
	expect((await search('languages=de&languages=ru&sort=price')).names).toEqual(['Алина', 'Дарья']);
	expect((await search('languages=xx')).error).toBe('validation');
});

it('shows where to come and how to call', async () => {
	const { body } = await h.call('GET', `/masters/${nails.id}`);
	expect(body).toMatchObject({ address: 'Улица 1, квартира 2', location: { lat: 55.79, lng: 49.12 } });
});

it('hides a blocked owner', async () => {
	await h.db.updateTable('users').set({ blocked_at: new Date() }).where('id', '=', hair.userId).execute();
	expect((await search('category=hair')).names).toEqual([]);
	await h.db.updateTable('users').set({ blocked_at: null }).where('id', '=', hair.userId).execute();
});

it('keeps favourites per person', async () => {
	const { token } = await h.signIn();
	await h.call('PUT', `/me/favorites/${nails.id}`, token);
	await h.call('PUT', `/me/favorites/${nails.id}`, token);
	expect((await h.call('GET', '/me/favorites', token)).body.items).toHaveLength(1);
	await h.call('DELETE', `/me/favorites/${nails.id}`, token);
	expect((await h.call('GET', '/me/favorites', token)).body.items).toEqual([]);
});

it('limits requests from one address', async () => {
	const strict = await createHarness({ rateLimitMax: 2 });
	const hit = () => strict.app.inject({ method: 'GET', url: '/v1/config' });
	const statuses = [await hit(), await hit(), await hit()].map((r) => r.statusCode);
	expect(statuses).toEqual([200, 200, 429]);
	await strict.close();
});

it('narrows the list to chosen services and to a day with free time', async () => {
	const tuesdays = await h.createMaster({
		schedule: [{ weekday: 2, start: '10:00', end: '19:00' }],
		services: [{ title: 'Педикюр с покрытием' }],
	});
	const found = async (extra: string) =>
		((await h.call('GET', `/masters?cityId=${h.cityId}&${extra}`)).body.items as { id: string }[]).map(
			(x) => x.id,
		);
	const title = `titles=${encodeURIComponent('Педикюр с покрытием')}`;
	expect(await found(title)).toContain(tuesdays.id);
	expect(await found(`titles=${encodeURIComponent('Укладка')}`)).not.toContain(tuesdays.id);
	expect(await found(`${title}&date=2026-06-02`)).toContain(tuesdays.id);
	expect(await found(`${title}&date=2026-06-03`)).not.toContain(tuesdays.id);
});
