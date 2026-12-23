import { afterAll, beforeAll, expect, it } from 'vitest';
import { createHarness, type Harness } from './harness';

let h: Harness;
beforeAll(async () => void (h = await createHarness()));
afterAll(() => h.close());

const PDF = Buffer.from(`%PDF-1.7\n${'x'.repeat(200)}`).toString('base64');
const laser = { category: 'laser' as const, title: 'Лазерная эпиляция ног', priceMinor: 8_000 };
const upload = (token: string, kind: string, fileBase64 = PDF) =>
  h.call('PUT', `/master/documents/${kind}`, token, { fileBase64 });
const decide = (id: string, documents_status: 'verified' | 'rejected') =>
  h.db.updateTable('masters').set({ documents_status }).where('id', '=', id).execute();

it('hides a master of medical procedures everywhere until the documents are checked', async () => {
  const m = await h.createMaster({
    services: [{}, laser],
    settings: { hotDiscount: true, location: { lat: 42.28, lng: 18.84 } },
    photos: [
      { category: 'laser', tags: ['Лазерная эпиляция ног'] },
      { category: 'nails', tags: ['Френч'] },
      { category: 'nails', tags: ['Дизайн'] },
    ],
  });
  const { token } = await h.signIn();
  const visible = async () => [
    (await h.call('GET', `/masters/${m.id}`)).status,
    (await h.call('GET', `/masters/${m.slug}`)).status,
    (await h.call('GET', `/masters?cityId=${h.cityId}`)).body.total,
    (await h.call('GET', `/feed?cityId=${h.cityId}`)).body.items.length,
    (await h.call('GET', `/chats/${m.id}`, token)).status,
  ];
  expect(await visible()).toEqual([404, 404, 0, 0, 404]);

  expect((await upload(m.token, 'diploma')).body.documents).toEqual({
    status: 'none',
    uploaded: ['diploma'],
  });
  expect((await upload(m.token, 'permit')).body.documents.status).toBe('review');
  expect(await visible()).toEqual([404, 404, 0, 0, 404]);
  await decide(m.id, 'verified');
  expect(await visible()).toEqual([200, 200, 1, 3, 200]);
  expect((await h.call('GET', `/masters/${m.id}`)).body.documentsVerified).toBe(true);

  // A replaced file is a new file: it has to be checked again.
  await upload(m.token, 'permit');
  expect((await visible())[0]).toBe(404);
  await h.call('DELETE', `/master/services/${m.services[1]!.id}`, m.token);
  expect((await visible())[0]).toBe(200);
});

it('does not send a profile for review without the documents', async () => {
  const m = await h.createMaster({ services: [laser], publish: false });
  const submit = () => h.call('POST', '/master/submit', m.token);
  expect((await submit()).error).toBe('documents_required');
  await upload(m.token, 'diploma');
  await upload(m.token, 'permit');
  expect((await submit()).body.status).toBe('review');
});

it('checks what the file really is and deletes replaced and abandoned ones', async () => {
  const m = await h.createMaster();
  const html = Buffer.from(`<html>${' '.repeat(200)}`).toString('base64');
  expect((await upload(m.token, 'diploma', html)).error).toBe('document_invalid');
  expect((await upload((await h.signIn()).token, 'diploma')).status).toBe(404);

  const stored = async () => {
    const row = await h.db
      .selectFrom('master_documents')
      .selectAll()
      .where('master_id', '=', m.id)
      .executeTakeFirstOrThrow();
    return `${row.file_key}.${row.extension}`;
  };
  await upload(m.token, 'diploma');
  const first = await stored();
  expect((await h.ctx.documents.read(first)).subarray(0, 5).toString()).toBe('%PDF-');
  await upload(m.token, 'diploma');
  const second = await stored();
  await expect(h.ctx.documents.read(first)).rejects.toThrow();
  await h.call('DELETE', '/me', m.token);
  await expect(h.ctx.documents.read(second)).rejects.toThrow();
});
