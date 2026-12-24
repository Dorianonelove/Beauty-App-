import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { deliverNotices, queueReminders } from '../src/services/notifications';
import { at, createHarness, type Harness } from './harness';

describe('push notifications', () => {
	let h: Harness;
	beforeAll(async () => {
		h = await createHarness();
	});
	afterAll(() => h.close());
	beforeEach(() => void h.setNow('2026-06-01T07:00:00Z'));

	const register = (token: string, name: string) =>
		h.call('PUT', '/me/push-token', token, {
			token: `ExponentPushToken[${name}]`,
			language: 'uk',
			locale: 'uk-UA',
		});
	const sent = async () => {
		await deliverNotices(h.ctx);
		return h.pushed.splice(0).map((m) => [m.to.slice(18, -1), m.title]);
	};

	it('tells the other side about a booking, a change and a reminder', async () => {
		const master = await h.createMaster();
		const client = await h.signIn();
		await register(master.token, 'master');
		await register(client.token, 'client');
		await sent();

		const booking = await h.book(client.token, master.serviceId, at('2026-06-03', '12:00'));
		expect(await sent()).toEqual([['master', 'Новий запис']]);

		h.setNow(at('2026-06-02', '12:30'));
		await queueReminders(h.ctx);
		await queueReminders(h.ctx);
		expect(await sent()).toEqual([['client', 'Нагадування про запис']]);

		await h.call('POST', `/master/bookings/${booking.body.id}/cancel`, master.token);
		expect(await sent()).toEqual([['client', 'Запис скасовано']]);
	});

	it('forgets the device on sign-out', async () => {
		const master = await h.createMaster();
		const client = await h.signIn();
		await register(master.token, 'gone');
		await h.call('POST', '/auth/logout', master.token);
		await h.book(client.token, master.serviceId, at('2026-06-04', '12:00'));
		expect(await sent()).toEqual([]);
	});

	it('refuses something that is not a push token', async () => {
		const client = await h.signIn();
		const res = await h.call('PUT', '/me/push-token', client.token, {
			token: 'x',
			language: 'uk',
			locale: 'uk-UA',
		});
		expect(res.status).toBe(400);
	});
});
