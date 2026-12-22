import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { at, createHarness, type Harness, START } from './harness';

let h: Harness;
beforeAll(async () => void (h = await createHarness()));
afterAll(() => h.close());
beforeEach(() => h.setNow(START));

const TUE = '2026-06-02';

it('keeps an unchecked master out of the catalog and direct links', async () => {
  const m = await h.createMaster({ publish: false });
  expect((await h.call('GET', '/master', m.token)).body.status).toBe('review');
  expect((await h.call('GET', `/masters/${m.id}`)).status).toBe(404);
  expect((await h.call('GET', `/masters/${m.slug}`)).status).toBe(404);
  const { token } = await h.signIn();
  expect((await h.book(token, m.serviceId, at(TUE, '12:00'))).status).toBe(404);
});

it('does not send an empty profile for review', async () => {
  for (const missing of [{ services: [] }, { schedule: [] }, { photos: [] }]) {
    const m = await h.createMaster({ ...missing, publish: false });
    expect((await h.call('POST', '/master/submit', m.token)).error).toBe('profile_incomplete');
    expect((await h.call('GET', '/master', m.token)).body.status).toBe('draft');
  }
});

it('shows a day with visits, closed time and free gaps', async () => {
  const m = await h.createMaster({
    schedule: [
      { weekday: 2, start: '10:00', end: '13:00' },
      { weekday: 2, start: '14:00', end: '19:00' },
    ],
  });
  const { token } = await h.signIn();
  await h.book(token, m.serviceId, at(TUE, '10:00'));
  const block = (start: string, end: string) =>
    h.call('POST', '/master/blocks', m.token, { date: TUE, start, end });
  expect((await block('11:00', '12:00')).error).toBe('time_occupied');
  expect((await block('14:00', '15:00')).status).toBe(200);

  const day = (await h.call('GET', `/master/day?date=${TUE}`, m.token)).body;
  expect(day).toMatchObject({
    isWorkingDay: true,
    earnedMinor: 190_000,
    bookings: [{ time: '10:00', client: { name: 'Катя Иванова' } }],
    blocks: [{ start: '14:00', end: '15:00' }],
    free: [
      { start: '11:30', end: '13:00' },
      { start: '15:00', end: '19:00' },
    ],
  });
  await h.call('DELETE', `/master/blocks/${day.blocks[0].id}`, m.token);
  expect((await h.call('GET', `/master/day?date=${TUE}`, m.token)).body.free).toHaveLength(2);
  expect((await h.call('GET', '/master/day', m.token)).body).toMatchObject({
    date: '2026-06-01',
    isWorkingDay: false,
  });
});

it('adds a client who called, outside hours if needed, but never over a visit', async () => {
  const m = await h.createMaster();
  const guest = (time: string) =>
    h.call('POST', '/master/bookings', m.token, {
      serviceId: m.serviceId,
      date: TUE,
      time,
      guestName: 'Марина',
      guestPhone: '+79005554433',
      idempotencyKey: randomUUID(),
    });
  expect((await guest('20:00')).body).toMatchObject({
    status: 'confirmed',
    client: { name: 'Марина', guestPhone: '+79005554433', reliability: null },
  });
  expect((await guest('19:00')).error).toBe('slot_taken');
});

it('rejects a schedule with overlapping or reversed intervals', async () => {
  const m = await h.createMaster();
  const save = (intervals: object[]) => h.call('PUT', '/master/schedule', m.token, { intervals });
  expect((await save([{ weekday: 1, start: '12:00', end: '10:00' }])).error).toBe('validation');
  const overlap = [
    { weekday: 1, start: '10:00', end: '13:00' },
    { weekday: 1, start: '12:00', end: '15:00' },
  ];
  expect((await save(overlap)).error).toBe('validation');
});

it('does not let one master touch another master’s services', async () => {
  const [a, b] = [await h.createMaster(), await h.createMaster()];
  const body = { category: 'nails', title: 'Взлом', priceMinor: 1, durationMin: 30 };
  expect((await h.call('PUT', `/master/services/${a.serviceId}`, b.token, body)).status).toBe(404);
  await h.call('DELETE', `/master/services/${a.serviceId}`, b.token);
  expect((await h.call('GET', `/masters/${a.id}`)).body.services).toHaveLength(1);
});

it('erases a deleted client and cancels their future visits', async () => {
  const m = await h.createMaster();
  const client = await h.signIn();
  const { body } = await h.book(client.token, m.serviceId, at(TUE, '12:00'));
  await h.call('DELETE', '/me', client.token);
  expect((await h.call('GET', '/me', client.token)).status).toBe(401);
  const seen = (await h.call('GET', `/master/bookings/${body.id}`, m.token)).body;
  expect(seen).toMatchObject({ status: 'cancelled_by_client', client: { name: 'Аккаунт удалён' } });
  const again = await h.signIn('Катя', client.phone);
  expect(again.id).not.toBe(client.id);
});

it('erases a deleted master and cancels their clients’ visits', async () => {
  const m = await h.createMaster();
  const client = await h.signIn();
  const { body } = await h.book(client.token, m.serviceId, at(TUE, '12:00'));
  await h.call('DELETE', '/me', m.token);
  expect((await h.call('GET', `/masters/${m.id}`)).status).toBe(404);
  expect((await h.call('GET', `/bookings/${body.id}`, client.token)).body).toMatchObject({
    status: 'cancelled_by_master',
    master: { name: 'Профиль удалён', isAvailable: false },
  });
});
