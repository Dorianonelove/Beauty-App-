import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from './harness';

describe('a master moving to another city', () => {
	let h: Harness;
	beforeAll(async () => {
		h = await createHarness();
	});
	afterAll(() => h.close());

	const cityIn = async (country: string, q: string) => {
		const found = (await h.call('GET', `/cities?country=${country}&q=${q}`)).body.items[0];
		return (await h.call('POST', '/cities', undefined, { geonameId: found.geonameId })).body.id as string;
	};
	const settings = (cityId: string) => ({
		name: 'Алина Соколова',
		cityId,
		about: '',
		phone: null,
		languages: ['ru'],
		hotDiscount: false,
		address: 'Новая улица 5',
		location: null,
		kidsAllowed: false,
		parking: false,
		sterileTools: false,
		manualConfirmation: false,
	});

	it('keeps the services where the currency is the same', async () => {
		const master = await h.createMaster();
		await h.db.updateTable('cities').set({ currency: 'EUR' }).where('id', '=', h.cityId).execute();
		const { body } = await h.call('PUT', '/master', master.token, settings(await cityIn('DE', 'berlin')));
		expect(body).toMatchObject({ cityName: 'Berlin', currency: 'EUR' });
		expect(body.services).toHaveLength(1);
	});

	it('removes the services when the currency changes', async () => {
		const master = await h.createMaster();
		const { body } = await h.call('PUT', '/master', master.token, settings(await cityIn('JP', 'osaka')));
		expect(body.currency).toBe('JPY');
		expect(body.services).toEqual([]);
	});

	it('is refused while a visit is booked', async () => {
		const master = await h.createMaster();
		await h.db
			.insertInto('bookings')
			.values({
				master_id: master.id,
				guest_name: 'Анна',
				status: 'confirmed',
				starts_at: new Date('2099-01-01T10:00:00Z'),
				ends_at: new Date('2099-01-01T11:00:00Z'),
				price_minor: 100,
				currency: 'EUR',
				created_by: master.userId,
				idempotency_key: crypto.randomUUID(),
				created_at: new Date(),
			})
			.execute();
		const res = await h.call('PUT', '/master', master.token, settings(await cityIn('DE', 'hamburg')));
		expect(res.status).toBe(409);
		expect(res.body.error.code).toBe('upcoming_bookings');
	});
});
