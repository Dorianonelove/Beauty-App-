import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { runMaintenance } from '../src/services/maintenance';
import { at, createHarness, type Harness, START } from './harness';

let h: Harness;
beforeAll(async () => void (h = await createHarness()));
afterAll(() => h.close());
beforeEach(() => h.setNow(START));

const TUE = '2026-06-02';
const slotsOn = async (masterId: string, serviceId: string, date: string, extra = '') => {
	const { body } = await h.call('GET', `/masters/${masterId}/availability?serviceIds=${serviceId}${extra}`);
	return body.days.find((d: any) => d.date === date).slots.map((s: any) => s.time) as string[];
};

describe('booking', () => {
	it('books a free time and fixes the price', async () => {
		const m = await h.createMaster();
		const client = await h.signIn();
		const { status, body } = await h.book(client.token, m.serviceId, at(TUE, '12:00'));
		expect(status).toBe(200);
		expect(body).toMatchObject({
			status: 'confirmed',
			date: TUE,
			time: '12:00',
			endTime: '13:30',
			priceMinor: 190_000,
			master: { address: 'Улица 1, квартира 2' },
		});
		await h.call('PUT', `/master/services/${m.serviceId}`, m.token, {
			category: 'nails',
			title: 'Дороже',
			priceMinor: 500_000,
			durationMin: 30,
		});
		const later = await h.call('GET', `/bookings/${body.id}`, client.token);
		expect(later.body).toMatchObject({
			priceMinor: 190_000,
			services: [{ title: 'Маникюр с гель-лаком', priceMinor: 190_000 }],
			endTime: '13:30',
		});
		expect(await slotsOn(m.id, m.serviceId, TUE)).not.toContain('13:00');
	});

	it('gives one time to exactly one of many simultaneous clients', async () => {
		const m = await h.createMaster();
		const clients = await Promise.all(Array.from({ length: 8 }, () => h.signIn()));
		const results = await Promise.all(
			clients.map((c, i) => h.book(c.token, m.serviceId, at(TUE, i % 2 ? '12:00' : '12:30'))),
		);
		expect(results.filter((r) => r.status === 200)).toHaveLength(1);
		expect(results.filter((r) => r.error === 'slot_taken')).toHaveLength(7);
	});

	it('forbids overlaps in the database itself', async () => {
		const m = await h.createMaster();
		const client = await h.signIn();
		const { body } = await h.book(client.token, m.serviceId, at(TUE, '12:00'));
		const row = await h.db
			.selectFrom('bookings')
			.selectAll()
			.where('id', '=', body.id)
			.executeTakeFirstOrThrow();
		const copy = h.db
			.insertInto('bookings')
			.values({
				...row,
				id: randomUUID(),
				idempotency_key: randomUUID(),
				starts_at: new Date(+row.starts_at + 60_000),
			})
			.execute();
		await expect(copy).rejects.toMatchObject({ code: '23P01' });
	});

	it('returns the same booking when a request is repeated', async () => {
		const m = await h.createMaster();
		const client = await h.signIn();
		const key = randomUUID();
		const [a, b] = await Promise.all([
			h.book(client.token, m.serviceId, at(TUE, '12:00'), key),
			h.book(client.token, m.serviceId, at(TUE, '12:00'), key),
		]);
		expect([a.status, b.status]).toEqual([200, 200]);
		expect(a.body.id).toBe(b.body.id);
	});

	it('refuses times that were never offered', async () => {
		const m = await h.createMaster();
		const { token } = await h.signIn();
		const refused = [
			at(TUE, '18:00'),
			at(TUE, '12:10'),
			at('2026-06-01', '09:00'),
			at('2026-07-20', '12:00'),
		];
		for (const time of refused) expect((await h.book(token, m.serviceId, time)).error).toBe('slot_taken');
	});

	it('needs a name, a session and somebody else as the master', async () => {
		const m = await h.createMaster();
		const nameless = await h.signIn(null);
		expect((await h.book(nameless.token, m.serviceId, at(TUE, '12:00'))).error).toBe(
			'profile_incomplete',
		);
		expect((await h.call('GET', '/bookings')).error).toBe('unauthorized');
		await h.call('PATCH', '/me', m.token, { name: 'Алина' });
		expect((await h.book(m.token, m.serviceId, at(TUE, '12:00'))).error).toBe('own_service');
	});

	it('hides other people’s bookings completely', async () => {
		const m = await h.createMaster();
		const other = await h.createMaster();
		const [owner, stranger] = [await h.signIn(), await h.signIn()];
		const { body } = await h.book(owner.token, m.serviceId, at(TUE, '12:00'));
		const move = { startsAt: at(TUE, '15:00') };
		for (const res of [
			await h.call('GET', `/bookings/${body.id}`, stranger.token),
			await h.call('POST', `/bookings/${body.id}/cancel`, stranger.token),
			await h.call('POST', `/bookings/${body.id}/reschedule`, stranger.token, move),
			await h.call('GET', `/master/bookings/${body.id}`, other.token),
			await h.call('POST', `/master/bookings/${body.id}/cancel`, other.token),
			await h.call('POST', `/master/bookings/${body.id}/reschedule`, other.token, move),
		]) {
			expect(res.status).toBe(404);
		}
	});
});

describe('several services in one visit', () => {
	const two = [
		{},
		{ category: 'brows' as const, title: 'Только коррекция', priceMinor: 1_250, durationMin: 25 },
	];

	it('takes the time of all of them and remembers the order', async () => {
		const m = await h.createMaster({ services: two });
		const { token } = await h.signIn();
		const ids = m.services.map((s) => s.id).reverse();
		const extra = `&serviceIds=${ids[0]}`;
		expect(await slotsOn(m.id, m.serviceId, TUE, extra)).not.toContain('17:30');
		expect(await slotsOn(m.id, m.serviceId, TUE)).toContain('17:30');
		const { body } = await h.book(token, ids, at(TUE, '12:00'));
		expect(body).toMatchObject({ endTime: '13:55', durationMin: 115, priceMinor: 191_250 });
		expect(body.services.map((s: any) => s.id)).toEqual(ids);
	});

	it('refuses a repeated service and one of another master', async () => {
		const [m, other] = [await h.createMaster(), await h.createMaster()];
		const { token } = await h.signIn();
		const time = at(TUE, '12:00');
		expect((await h.book(token, [m.serviceId, m.serviceId], time)).error).toBe('validation');
		expect((await h.book(token, [m.serviceId, other.serviceId], time)).error).toBe('not_found');
		expect((await h.book(token, [], time)).error).toBe('validation');
	});
});

describe('time freed at short notice', () => {
	const offers = async (token?: string) =>
		(await h.call('GET', `/hot?cityId=${h.cityId}`, token)).body.items as any[];

	it('is discounted for everybody except the person who cancelled', async () => {
		const m = await h.createMaster({ settings: { hotDiscount: true } });
		const plain = await h.createMaster();
		const [a, b] = [await h.signIn(), await h.signIn()];
		for (const { serviceId } of [m, plain]) {
			const { body } = await h.book(a.token, serviceId, at(TUE, '12:00'));
			await h.call('POST', `/bookings/${body.id}/cancel`, a.token);
		}
		expect(await offers()).toMatchObject([
			{ master: { id: m.id }, slot: { time: '12:00', discountPercent: 20 }, priceMinor: 152_000 },
		]);
		expect(await offers(a.token)).toEqual([]);

		const booked = (await h.book(b.token, m.serviceId, at(TUE, '12:00'))).body;
		expect(booked).toMatchObject({ priceMinor: 152_000, discountPercent: 20 });
		expect(await offers()).toEqual([]);
		const move = { startsAt: at(TUE, '15:00') };
		const moved = await h.call('POST', `/bookings/${booked.id}/reschedule`, b.token, move);
		expect(moved.body).toMatchObject({ priceMinor: 190_000, discountPercent: 0 });
	});

	it('keeps its full price when the visit was further away than tomorrow', async () => {
		const m = await h.createMaster({ settings: { hotDiscount: true } });
		const { token } = await h.signIn();
		const { body } = await h.book(token, m.serviceId, at('2026-06-03', '12:00'));
		await h.call('POST', `/bookings/${body.id}/cancel`, token);
		expect((await offers()).filter((o) => o.master.id === m.id)).toEqual([]);
	});
});

it('does not offer a discounted time that starts within the hour', async () => {
	const m = await h.createMaster({ settings: { hotDiscount: true } });
	const { token } = await h.signIn();
	const { body } = await h.book(token, m.serviceId, at(TUE, '12:00'));
	await h.call('POST', `/bookings/${body.id}/cancel`, token);
	const offered = async () =>
		((await h.call('GET', `/hot?cityId=${h.cityId}`)).body.items as any[]).filter(
			(o) => o.master.id === m.id,
		);
	h.setNow(new Date(+new Date(at(TUE, '12:00')) - 30 * 60_000));
	expect(await offered()).toEqual([]);
	h.setNow(new Date(+new Date(at(TUE, '12:00')) - 90 * 60_000));
	expect(await offered()).toHaveLength(1);
	const listed = async () =>
		(
			(await h.call('GET', `/masters?cityId=${h.cityId}&discounted=true`)).body.items as {
				id: string;
			}[]
		).map((x) => x.id);
	expect(await listed()).toContain(m.id);
});

it('tells a waiting client when a full day gets free time', async () => {
	const m = await h.createMaster({ schedule: [{ weekday: 2, start: '12:00', end: '13:30' }] });
	const [a, b] = [await h.signIn(), await h.signIn()];
	const { body } = await h.book(a.token, m.serviceId, at(TUE, '12:00'));
	await h.call('PUT', `/masters/${m.id}/waitlist/${TUE}`, b.token, { durationMin: 90 });
	const waiting = async () => (await h.call('GET', '/me/waitlist', b.token)).body.items;
	expect(await waiting()).toMatchObject([{ master: { id: m.id }, date: TUE, slot: null }]);
	await h.call('POST', `/bookings/${body.id}/cancel`, a.token);
	expect(await waiting()).toMatchObject([{ slot: { time: '12:00' } }]);
	await h.call('DELETE', `/masters/${m.id}/waitlist/${TUE}`, b.token);
	expect(await waiting()).toEqual([]);
});

describe('moving and cancelling', () => {
	it('frees the old time at once and may overlap its own old time', async () => {
		const m = await h.createMaster();
		const { token } = await h.signIn();
		const { body } = await h.book(token, m.serviceId, at(TUE, '12:00'));
		const moved = await h.call('POST', `/bookings/${body.id}/reschedule`, token, {
			startsAt: at(TUE, '12:30'),
		});
		expect(moved.body).toMatchObject({ id: body.id, time: '12:30', endTime: '14:00' });
		expect(await slotsOn(m.id, m.serviceId, TUE)).toContain('10:30');
		await h.call('POST', `/bookings/${body.id}/cancel`, token);
		expect(await slotsOn(m.id, m.serviceId, TUE)).toContain('12:30');
	});

	it('does not move onto another client', async () => {
		const m = await h.createMaster();
		const [a, b] = [await h.signIn(), await h.signIn()];
		await h.book(a.token, m.serviceId, at(TUE, '12:00'));
		const { body } = await h.book(b.token, m.serviceId, at(TUE, '15:00'));
		const res = await h.call('POST', `/bookings/${body.id}/reschedule`, b.token, {
			startsAt: at(TUE, '12:30'),
		});
		expect(res.error).toBe('slot_taken');
		expect((await h.call('GET', `/bookings/${body.id}`, b.token)).body.time).toBe('15:00');
	});

	it('counts a cancellation as late only within 12 hours', async () => {
		const m = await h.createMaster();
		const { token } = await h.signIn();
		const early = await h.book(token, m.serviceId, at(TUE, '12:00'));
		const late = await h.book(token, m.serviceId, at(TUE, '15:00'));
		h.setNow(at(TUE, '00:00'));
		await h.call('POST', `/bookings/${early.body.id}/cancel`, token);
		expect((await h.call('GET', '/me', token)).body.reliability).toBeNull();
		h.setNow(at(TUE, '03:01'));
		expect((await h.call('GET', `/bookings/${late.body.id}`, token)).body.cancelIsLate).toBe(true);
		await h.call('POST', `/bookings/${late.body.id}/cancel`, token);
		expect((await h.call('GET', '/me', token)).body.reliability).toBe(3);
	});

	it('cannot change a visit that has started or was cancelled', async () => {
		const m = await h.createMaster();
		const { token } = await h.signIn();
		const { body } = await h.book(token, m.serviceId, at(TUE, '12:00'));
		h.setNow(at(TUE, '12:00'));
		expect((await h.call('POST', `/bookings/${body.id}/cancel`, token)).error).toBe('too_late');
		const next = await h.book(token, m.serviceId, at(TUE, '15:00'));
		await h.call('POST', `/bookings/${next.body.id}/cancel`, token);
		expect((await h.call('POST', `/bookings/${next.body.id}/cancel`, token)).error).toBe('wrong_status');
	});
});

describe('manual confirmation', () => {
	it('holds the time for two hours, then releases it', async () => {
		const m = await h.createMaster({ settings: { manualConfirmation: true } });
		const [a, b] = [await h.signIn(), await h.signIn()];
		const { body } = await h.book(a.token, m.serviceId, at(TUE, '12:00'));
		expect(body.status).toBe('pending');
		expect((await h.call('GET', '/master/bookings/pending', m.token)).body.items).toHaveLength(1);
		expect((await h.book(b.token, m.serviceId, at(TUE, '12:00'))).error).toBe('slot_taken');

		h.setNow(new Date(+START + 2 * 3_600_000));
		expect((await h.call('POST', `/master/bookings/${body.id}/confirm`, m.token)).error).toBe('too_late');
		expect((await h.book(b.token, m.serviceId, at(TUE, '12:00'))).status).toBe(200);
		expect((await h.call('GET', `/bookings/${body.id}`, a.token)).body).toMatchObject({
			status: 'cancelled_by_master',
			expired: true,
		});
	});

	it('is confirmed by the master and asked again after the client moves it', async () => {
		const m = await h.createMaster({ settings: { manualConfirmation: true } });
		const { token } = await h.signIn();
		const { body } = await h.book(token, m.serviceId, at(TUE, '12:00'));
		expect((await h.call('POST', `/master/bookings/${body.id}/confirm`, m.token)).body.status).toBe(
			'confirmed',
		);
		const moved = await h.call('POST', `/bookings/${body.id}/reschedule`, token, {
			startsAt: at(TUE, '15:00'),
		});
		expect(moved.body.status).toBe('pending');
	});

	it('is cleaned up by the periodic job', async () => {
		const m = await h.createMaster({ settings: { manualConfirmation: true } });
		const { token } = await h.signIn();
		const { body } = await h.book(token, m.serviceId, at(TUE, '12:00'));
		h.setNow(new Date(+START + 3 * 3_600_000));
		await runMaintenance(h.ctx);
		expect((await h.call('GET', `/bookings/${body.id}`, token)).body.expired).toBe(true);
	});
});

describe('visits, reviews and disputes', () => {
	const review = { quality: 5, cleanliness: 4, punctuality: 3, priceMatched: true, text: 'Хорошо' };

	async function visit() {
		const m = await h.createMaster();
		const client = await h.signIn();
		const { body } = await h.book(client.token, m.serviceId, at(TUE, '12:00'));
		const mark = (outcome: string) =>
			h.call('POST', `/master/bookings/${body.id}/mark`, m.token, { outcome });
		const rate = () => h.call('POST', `/bookings/${body.id}/review`, client.token, review);
		return { m, client, id: body.id as string, mark, rate };
	}

	it('accepts one review per visit and only after it', async () => {
		const v = await visit();
		expect((await v.rate()).status).toBe(409);
		expect((await v.mark('on_time')).error).toBe('too_late');
		h.setNow(at(TUE, '13:30'));
		await v.mark('on_time');
		expect((await v.rate()).body.review).toEqual(review);
		expect((await v.rate()).error).toBe('review_exists');

		const profile = (await h.call('GET', `/masters/${v.m.slug}`)).body;
		expect(profile).toMatchObject({ rating: 4, reviewCount: 1, scores: { quality: 5, punctuality: 3 } });
		const reviews = (await h.call('GET', `/masters/${v.m.id}/reviews`)).body;
		expect(reviews.items).toMatchObject([{ authorName: 'Катя', text: 'Хорошо' }]);

		const reply = (token: string) =>
			h.call('POST', `/master/reviews/${reviews.items[0].id}/reply`, token, { text: 'Спасибо!' });
		expect((await reply((await h.createMaster()).token)).status).toBe(404);
		expect((await reply(v.m.token)).status).toBe(200);
		expect((await reply(v.m.token)).status).toBe(404);
	});

	it('lets the client review even if the master never marks the visit', async () => {
		const v = await visit();
		h.setNow(at(TUE, '14:00'));
		expect((await v.rate()).status).toBe(200);
		expect((await v.mark('no_show')).error).toBe('review_exists');
		expect((await v.mark('late')).status).toBe(200);
	});

	it('closes reviews after 30 days and never opens them for a no-show', async () => {
		const late = await visit();
		const missed = await visit();
		h.setNow(at(TUE, '14:00'));
		await missed.mark('no_show');
		expect((await missed.rate()).error).toBe('wrong_status');
		h.setNow('2026-07-03T00:00:00Z');
		expect((await late.rate()).error).toBe('too_late');
	});

	it('warns the master after two no-shows, but not while they are disputed', async () => {
		const m = await h.createMaster();
		const { token } = await h.signIn();
		const ids: string[] = [];
		for (const time of ['10:00', '12:00', '18:00']) {
			ids.push((await h.book(token, m.serviceId, at(TUE, time === '18:00' ? '17:00' : time))).body.id);
		}
		h.setNow(at(TUE, '14:00'));
		for (const id of ids.slice(0, 2)) {
			await h.call('POST', `/master/bookings/${id}/mark`, m.token, { outcome: 'no_show' });
		}
		const seen = async () =>
			(await h.call('GET', `/master/bookings/${ids[2]}`, m.token)).body.client.reliability;
		expect(await seen()).toMatchObject({ noShows: 2, warning: true, score: 1 });
		const dispute = () =>
			h.call('POST', `/bookings/${ids[0]}/dispute`, token, { text: 'Я была на месте' });
		expect((await dispute()).body.disputed).toBe(true);
		expect((await dispute()).error).toBe('wrong_status');
		expect(await seen()).toMatchObject({ noShows: 1, warning: false });
		h.setNow('2026-06-10T00:00:00Z');
		const old = await h.call('POST', `/bookings/${ids[1]}/dispute`, token, { text: 'Я была на месте' });
		expect(old.error).toBe('too_late');
	});
});
