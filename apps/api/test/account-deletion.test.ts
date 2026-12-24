import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHarness, type Harness } from './harness';

describe('account deletion page', () => {
	let h: Harness;
	beforeAll(async () => {
		h = await createHarness();
	});
	afterAll(() => h.close());

	const ask = (phone: string) => h.call('POST', '/account-deletion/code', undefined, { phone });
	const remove = (phone: string, code: string) =>
		h.call('POST', '/account-deletion', undefined, { phone, code, reason: 'bugs', comment: 'Slow' });

	it('is served in Ukrainian', async () => {
		const res = await h.app.inject({ method: 'GET', url: '/delete-account' });
		expect(res.statusCode).toBe(200);
		expect(res.body).toContain('Видалення акаунта');
	});

	it('deletes the account and keeps an anonymous reason', async () => {
		const user = await h.signIn();
		h.setNow('2026-06-01T07:02:00Z');
		await ask(user.phone);
		expect((await remove(user.phone, h.codes.get(user.phone)!)).status).toBe(200);
		expect((await h.call('GET', '/me', user.token)).status).toBe(401);
		const rows = await h.db.selectFrom('account_deletions').selectAll().execute();
		expect(rows).toMatchObject([{ reason: 'bugs', comment: 'Slow', was_master: false }]);
	});

	it('sends nothing to a number without an account and creates none', async () => {
		const phone = '+380671234567';
		expect((await ask(phone)).status).toBe(200);
		expect(h.codes.has(phone)).toBe(false);
		expect((await remove(phone, '000000')).error).toBe('code_invalid');
		expect(await h.db.selectFrom('users').select('id').where('phone', '=', phone).execute()).toEqual([]);
	});

	it('does not accept a sign-in code', async () => {
		const phone = '+380671234568';
		await h.call('POST', '/auth/code', undefined, { phone, acceptedLegalVersion: 'draft-1' });
		expect((await remove(phone, h.codes.get(phone)!)).error).toBe('code_expired');
	});
});
