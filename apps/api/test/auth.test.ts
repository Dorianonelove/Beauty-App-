import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { createHarness, type Harness, START } from './harness';

let h: Harness;
beforeAll(async () => void (h = await createHarness()));
afterAll(() => h.close());
beforeEach(() => h.setNow(START));

const minutes = (n: number) => new Date(+START + n * 60_000);
const send = (phone: string, version = 'draft-1') =>
  h.call('POST', '/auth/code', undefined, { phone, acceptedLegalVersion: version });
const verify = (phone: string, code: string) => h.call('POST', '/auth/verify', undefined, { phone, code });
const wrong = (phone: string) => (h.codes.get(phone) === '000000' ? '111111' : '000000');

it('stores nothing about a phone until the current terms are accepted', async () => {
  expect((await send('+79001110000', 'old')).error).toBe('consent_required');
  expect(
    await h.db.selectFrom('login_codes').selectAll().where('phone', '=', '+79001110000').execute(),
  ).toEqual([]);
});

it('signs in and records the consent', async () => {
  const user = await h.signIn('Катя', '+79001110001');
  const { body } = await h.call('GET', '/me', user.token);
  expect(body).toMatchObject({ phone: '+79001110001', name: 'Катя', isMaster: false, reliability: null });
  const consents = await h.db.selectFrom('consents').selectAll().where('user_id', '=', user.id).execute();
  expect(consents).toMatchObject([{ legal_version: 'draft-1' }]);
});

it('limits how often codes are sent, even for parallel requests', async () => {
  const phone = '+79001110002';
  const statuses = (await Promise.all([send(phone), send(phone), send(phone)])).map((r) => r.status);
  expect(statuses.sort()).toEqual([200, 429, 429]);
  for (const m of [2, 4, 6, 8]) {
    h.setNow(minutes(m));
    expect((await send(phone)).status).toBe(200);
  }
  h.setNow(minutes(10));
  expect((await send(phone)).error).toBe('rate_limited');
});

it('locks a code after five wrong attempts', async () => {
  const phone = '+79001110003';
  await send(phone);
  for (let i = 0; i < 5; i++) expect((await verify(phone, wrong(phone))).error).toBe('code_invalid');
  expect((await verify(phone, h.codes.get(phone)!)).error).toBe('code_expired');
});

it('rejects a code after five minutes and a code used twice', async () => {
  const phone = '+79001110004';
  await send(phone);
  h.setNow(minutes(5));
  expect((await verify(phone, h.codes.get(phone)!)).error).toBe('code_expired');
  await send(phone);
  expect((await verify(phone, h.codes.get(phone)!)).status).toBe(200);
  expect((await verify(phone, h.codes.get(phone)!)).error).toBe('code_expired');
});

it('stops a blocked person everywhere at once', async () => {
  const user = await h.signIn();
  await h.db.updateTable('users').set({ blocked_at: START }).where('id', '=', user.id).execute();
  expect((await h.call('GET', '/me', user.token)).error).toBe('unauthorized');
  h.setNow(minutes(2));
  await send(user.phone);
  expect((await verify(user.phone, h.codes.get(user.phone)!)).error).toBe('user_blocked');
});

it('ends the session on logout and after it expires', async () => {
  const a = await h.signIn();
  await h.call('POST', '/auth/logout', a.token);
  expect((await h.call('GET', '/me', a.token)).status).toBe(401);
  const b = await h.signIn();
  h.setNow(minutes(181 * 24 * 60));
  expect((await h.call('GET', '/me', b.token)).status).toBe(401);
});
