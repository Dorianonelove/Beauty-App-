import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { at, createHarness, type Harness } from './harness';

let h: Harness;
beforeAll(async () => void (h = await createHarness()));
afterAll(() => h.close());

const say = (token: string, path: string, message: object, idempotencyKey: string = randomUUID()) =>
  h.call('POST', `${path}/messages`, token, { ...message, idempotencyKey });
const unread = async (token: string, root: string) =>
  (await h.call('GET', root, token)).body.items.map((c: any) => c.unread);

async function pair() {
  const m = await h.createMaster();
  await h.call('PATCH', '/me', m.token, { name: 'Милица' });
  const client = await h.signIn();
  return { m, client, toMaster: `/chats/${m.id}`, toClient: `/master/chats/${client.id}` };
}

it('carries phrases as codes and typed text as it is, and counts what is unread', async () => {
  const { m, client, toMaster, toClient } = await pair();
  expect((await h.call('GET', toMaster, client.token)).body).toMatchObject({ messages: [], canWrite: true });
  await say(client.token, toMaster, { phrase: 'question' });
  await say(client.token, toMaster, { text: '  Можно с собакой?  ' });
  expect(await unread(m.token, '/master/chats')).toEqual([2]);
  expect(await unread(client.token, '/chats')).toEqual([0]);

  const { messages, peer } = (await h.call('GET', toClient, m.token)).body;
  expect(peer).toMatchObject({ id: client.id, name: 'Катя Иванова' });
  expect(messages).toMatchObject([
    { from: 'client', phrase: 'question', text: null },
    { from: 'client', phrase: null, text: 'Можно с собакой?' },
  ]);
  await h.call('POST', `${toClient}/read`, m.token, { upTo: messages[1].id });
  expect(await unread(m.token, '/master/chats')).toEqual([0]);
  await say(m.token, toClient, { phrase: 'waiting' });
  expect(await unread(client.token, '/chats')).toEqual([1]);
  expect((await say(client.token, toMaster, { phrase: 'waiting' })).error).toBe('validation');
  expect((await say(client.token, toMaster, { text: '   ' })).error).toBe('validation');
});

it('delivers a repeated message once', async () => {
  const { client, toMaster } = await pair();
  const key = randomUUID();
  const send = () => say(client.token, toMaster, { text: 'Привет' }, key);
  const [a, b] = await Promise.all([send(), send()]);
  expect(a.body.id).toBe(b.body.id);
  expect((await h.call('GET', toMaster, client.token)).body.messages).toHaveLength(1);
});

it('lets a master write first only to their own clients', async () => {
  const { m, client, toClient } = await pair();
  expect((await say(m.token, toClient, { phrase: 'hello' })).status).toBe(404);
  await h.book(client.token, m.serviceId, at('2026-06-02', '12:00'));
  expect((await say(m.token, toClient, { phrase: 'hello' })).status).toBe(200);
});

it('keeps conversations private and stops when either side blocks', async () => {
  const { m, client, toMaster, toClient } = await pair();
  await say(client.token, toMaster, { text: 'Секрет' });
  const [other, stranger] = [await h.createMaster(), await h.signIn()];
  expect((await h.call('GET', toClient, other.token)).status).toBe(404);
  expect((await h.call('GET', toMaster, stranger.token)).body.messages).toEqual([]);

  await h.call('POST', `${toMaster}/block`, client.token, { blocked: true });
  expect((await say(m.token, toClient, { text: 'Ответьте' })).error).toBe('forbidden');
  expect((await h.call('GET', toMaster, client.token)).body).toMatchObject({
    canWrite: false,
    blockedByMe: true,
  });
  await h.call('POST', `${toMaster}/block`, client.token, { blocked: false });
  expect((await say(m.token, toClient, { text: 'Спасибо' })).status).toBe(200);
});

it('erases conversations together with either account', async () => {
  const { m, client, toMaster } = await pair();
  await say(client.token, toMaster, { text: 'Мой адрес' });
  await h.call('DELETE', '/me', client.token);
  expect((await h.call('GET', '/master/chats', m.token)).body.items).toEqual([]);
  expect(
    await h.db.selectFrom('chat_messages').selectAll().where('body', '=', 'Мой адрес').execute(),
  ).toEqual([]);
});

it('accepts a complaint about something that exists', async () => {
  const { m, client } = await pair();
  const complain = (targetId: string) =>
    h.call('POST', '/complaints', client.token, { target: 'master', targetId, text: 'Чужие фотографии' });
  expect((await complain(m.id)).status).toBe(200);
  expect((await complain(randomUUID())).status).toBe(404);
});
