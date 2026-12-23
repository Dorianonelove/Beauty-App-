import sharp from 'sharp';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createHarness, type Harness, START } from './harness';

let h: Harness;
beforeAll(async () => void (h = await createHarness()));
afterAll(() => h.close());

const picture = async (width = 2000, height = 1000) =>
  (
    await sharp({ create: { width, height, channels: 3, background: '#c2274d' } })
      .jpeg()
      .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '55/1 47/1 0/1' } })
      .toBuffer()
  ).toString('base64');
const upload = async (token: string, body: object = {}) =>
  h.call('POST', '/master/works', token, {
    imageBase64: await picture(),
    category: 'nails',
    tags: ['Френч'],
    caption: 'Тонкий френч',
    ...body,
  });
const file = (path: string) => h.app.inject({ method: 'GET', url: path });
const feed = (query = '', token?: string) => h.call('GET', `/feed?cityId=${h.cityId}${query}`, token);

it('shrinks an uploaded photo and removes the place it was taken', async () => {
  const m = await h.createMaster({ photos: [] });
  const { body } = await upload(m.token);
  const { photo } = body.items[0];
  expect(photo).toMatchObject({ width: 1280, height: 640 });
  const large = await file(photo.large);
  expect(large.headers['content-type']).toBe('image/jpeg');
  const meta = await sharp(large.rawPayload).metadata();
  expect([meta.width, meta.exif]).toEqual([1280, undefined]);
  expect((await sharp((await file(photo.small)).rawPayload).metadata()).width).toBe(480);
  expect((await h.call('GET', `/masters/${m.id}`)).body.cover).toEqual(photo);

  await h.call('DELETE', `/master/works/${body.items[0].id}`, m.token);
  expect((await file(photo.large)).statusCode).toBe(404);
});

it('refuses files that are not pictures and tags from another category', async () => {
  const m = await h.createMaster({ photos: [] });
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="99" height="99">${' '.repeat(99)}</svg>`,
  );
  expect((await upload(m.token, { imageBase64: svg.toString('base64') })).error).toBe('photo_invalid');
  const text = Buffer.from('not a picture '.repeat(20)).toString('base64');
  expect((await upload(m.token, { imageBase64: text })).error).toBe('photo_invalid');
  expect((await upload(m.token, { tags: ['Локоны'] })).error).toBe('validation');
  const client = await h.signIn();
  expect((await upload(client.token)).status).toBe(404);
});

it('hides photos of unchecked masters and photos stopped by moderation', async () => {
  const m = await h.createMaster({
    photos: [{ category: 'massage', tags: ['Общий массаж'] }],
    publish: false,
  });
  expect((await feed('&category=massage')).body.items).toEqual([]);
  await h.db.updateTable('masters').set({ status: 'published' }).where('id', '=', m.id).execute();
  const { body } = await upload(m.token, { category: 'massage', tags: ['Общий массаж'] });
  expect((await feed('&category=massage')).body.items).toHaveLength(2);
  const { id, photo } = body.items.find((w: any) => w.caption === 'Тонкий френч');
  await h.db.updateTable('works').set({ hidden_at: START }).where('id', '=', id).execute();
  expect((await feed('&category=massage')).body.items).toHaveLength(1);
  expect((await file(photo.large)).statusCode).toBe(404);
  expect((await h.call('GET', `/works/${id}/similar`)).status).toBe(404);
});

it('pages through the feed without repeats, even when photos share a moment', async () => {
  await h.createMaster();
  await h.createMaster();
  const seen: string[] = [];
  let cursor = '';
  do {
    const { body } = await feed(`&limit=2${cursor && `&cursor=${encodeURIComponent(cursor)}`}`);
    seen.push(...body.items.map((w: any) => w.id));
    cursor = body.nextCursor;
  } while (cursor);
  expect(new Set(seen).size).toBe(seen.length);
  expect(seen).toHaveLength((await feed('&limit=50')).body.items.length);
  expect((await feed('&cursor=nonsense')).error).toBe('validation');
});

it('counts likes once per person and knows who liked', async () => {
  const m = await h.createMaster();
  const [a, b] = [await h.signIn(), await h.signIn()];
  const mine = async (token?: string) => (await h.call('GET', `/masters/${m.id}/works`, token)).body.items[0];
  const { id } = await mine();
  await h.call('PUT', `/works/${id}/like`, a.token);
  await h.call('PUT', `/works/${id}/like`, a.token);
  await h.call('PUT', `/works/${id}/like`, b.token);
  expect(await mine(a.token)).toMatchObject({ likes: 2, liked: true });
  await h.call('DELETE', `/works/${id}/like`, a.token);
  expect(await mine(a.token)).toMatchObject({ likes: 1, liked: false });
  expect(await mine()).toMatchObject({ likes: 1, liked: false });
  expect((await h.call('PUT', `/works/${id}/like`)).status).toBe(401);
});

it('keeps favourite works per person', async () => {
  const m = await h.createMaster();
  const { token } = await h.signIn();
  const [work] = (await h.call('GET', `/masters/${m.id}/works`)).body.items;
  await h.call('PUT', `/me/favorites/works/${work.id}`, token);
  expect((await h.call('GET', '/me/favorites/works', token)).body.items).toMatchObject([
    { id: work.id, saved: true },
  ]);
  await h.call('DELETE', `/me/favorites/works/${work.id}`, token);
  expect((await h.call('GET', '/me/favorites/works', token)).body.items).toEqual([]);
});

it('finds who does the same: one work per master, the closest first', async () => {
  const hair = (...tags: string[]) => ({ category: 'hair' as const, tags });
  const original = await h.createMaster({ photos: [hair('Каре', 'Окрашивание')] });
  const partly = await h.createMaster({ photos: [hair('Каре'), hair('Каре', 'Укладка')] });
  const fully = await h.createMaster({ photos: [hair('Каре'), hair('Каре', 'Окрашивание')] });
  await h.createMaster({ photos: [hair('Локоны')] });
  const [work] = (await h.call('GET', `/masters/${original.id}/works`)).body.items;
  const { items } = (await h.call('GET', `/works/${work.id}/similar`)).body;
  expect(items.map((w: any) => w.master.id)).toEqual([original.id, fully.id, partly.id]);
  expect(items[1].tags).toContain('Окрашивание');
});

it('does not let one master delete another master’s photo', async () => {
  const [a, b] = [await h.createMaster(), await h.createMaster()];
  const [work] = (await h.call('GET', '/master/works', a.token)).body.items;
  expect((await h.call('DELETE', `/master/works/${work.id}`, b.token)).status).toBe(404);
});

it('deletes the files together with the account', async () => {
  const m = await h.createMaster({ photos: [] });
  const { photo } = (await upload(m.token)).body.items[0];
  await h.call('DELETE', '/me', m.token);
  const key = photo.large.split('/')[3];
  expect(await h.ctx.photos.read(key, 'large')).toBeNull();
});
