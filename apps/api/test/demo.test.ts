import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { loadEnv } from '../src/env';
import { createSmsSender } from '../src/sms';
import { databaseStorage } from '../src/storage';
import { createHarness, type Harness } from './harness';

let h: Harness;
let webDir: string;
beforeAll(async () => {
  webDir = await mkdtemp(path.join(tmpdir(), 'web-'));
  await writeFile(path.join(webDir, 'index.html'), '<p>app</p>');
  h = await createHarness({ webDir });
});
afterAll(async () => {
  await h.close();
  await rm(webDir, { recursive: true });
});

it('serves the app on every screen address and keeps the API answers', async () => {
  const get = (url: string, accept = 'text/html') => h.app.inject({ url, headers: { accept } });
  for (const url of ['/', '/map', '/chats/client/1?x=1']) {
    const res = await get(url);
    expect([res.statusCode, res.body]).toEqual([200, '<p>app</p>']);
  }
  expect((await get('/v1/nothing')).json().error.code).toBe('not_found');
  expect((await get('/missing.js', '*/*')).statusCode).toBe(404);
  expect((await get('/../package.json')).body).not.toContain('beauty');
});

it('signs in with the demo code only when it is set', async () => {
  const env = { DATABASE_URL: 'x', CODE_SECRET: 'x'.repeat(32), NODE_ENV: 'production' };
  expect(() => createSmsSender(loadEnv(env))).toThrow('No SMS provider');
  expect(() => loadEnv({ ...env, DEMO_CODE: '12' })).toThrow('6 digits');
  createSmsSender(loadEnv({ ...env, DEMO_CODE: '246810' }));

  const login = async (phone: string) => {
    await h.call('POST', '/auth/code', undefined, { phone, acceptedLegalVersion: 'draft-1' });
    return (await h.call('POST', '/auth/verify', undefined, { phone, code: '246810' })).status;
  };
  expect(await login('+38267111111')).toBe(422);
  h.ctx.demoCode = '246810';
  expect(await login('+38267222222')).toBe(200);
  h.ctx.demoCode = undefined;
});

it('keeps files in the database', async () => {
  const { photos, documents } = databaseStorage(h.db);
  await photos.save('a', 'large', Buffer.from('one'));
  await photos.save('a', 'large', Buffer.from('two'));
  await documents.save('a', Buffer.from('paper'));
  expect((await photos.read('a', 'large'))?.toString()).toBe('two');
  expect(await photos.read('a', 'small')).toBeNull();
  await photos.remove('a');
  expect(await photos.read('a', 'large')).toBeNull();
  expect((await documents.read('a')).toString()).toBe('paper');
  await documents.remove('a');
  await expect(documents.read('a')).rejects.toThrow();
});
