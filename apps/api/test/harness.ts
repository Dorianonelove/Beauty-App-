import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { CategoryCode, ServiceBody, WorkingInterval } from '@beauty/contract';
import { sql } from 'kysely';
import { type AppOptions, buildApp } from '../src/app';
import type { Context } from '../src/context';
import { createDb } from '../src/db';
import { migrateToLatest } from '../src/db/migrate';
import { privateStorage } from '../src/documents';
import { diskStorage } from '../src/photos';

const ADMIN_URL = process.env.TEST_DATABASE_URL ?? 'postgres://beauty:beauty@localhost:5432/postgres';

/** Monday, 10:00 in Kazan-like UTC+3. */
export const START = new Date('2026-06-01T07:00:00Z');
export const ZONE = 'Europe/Moscow';

/** The real API on a fresh real database: only the clock and SMS are under the test's control. */
export async function createHarness(options: Partial<AppOptions> = {}) {
  const name = `test_${randomUUID().replaceAll('-', '')}`;
  const admin = createDb(ADMIN_URL, 1);
  await sql.raw(`create database ${name}`).execute(admin);
  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  const db = createDb(url.toString());
  await migrateToLatest(db);

  const photoDir = await mkdtemp(path.join(tmpdir(), 'photos-'));
  let now = START;
  const codes = new Map<string, string>();
  const ctx: Context = {
    db,
    now: () => now,
    photos: diskStorage(photoDir),
    documents: privateStorage(path.join(photoDir, 'documents')),
    codeSecret: 'test-secret-test-secret-test-secret',
    sms: { sendLoginCode: async (phone, code) => void codes.set(phone, code) },
  };
  const app = await buildApp(ctx, {
    webOrigins: [],
    trustProxy: false,
    logger: false,
    rateLimitMax: 100_000,
    ...options,
  });
  // The tests live in their own city; the real ones from the migration stay closed.
  await db.updateTable('cities').set({ is_active: false }).execute();
  const city = await db
    .insertInto('cities')
    .values({ name: 'Тест', timezone: ZONE, currency: 'RUB', is_active: true })
    .returning('id')
    .executeTakeFirstOrThrow();

  let nextPhone = 79990000000;
  let nextIp = 1;

  async function call<T = any>(method: string, path: string, token?: string, body?: object) {
    const res = await app.inject({
      method: method as 'GET',
      url: `/v1${path}`,
      // Separate addresses, so the per-address login limit does not get in the way.
      remoteAddress: `10.0.${nextIp >> 8}.${nextIp++ & 255}`,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      ...(body ? { payload: body } : {}),
    });
    const json = res.json();
    return { status: res.statusCode, body: json as T, error: json.error?.code as string | undefined };
  }

  async function signIn(name: string | null = 'Катя Иванова', phone = `+${nextPhone++}`) {
    await call('POST', '/auth/code', undefined, { phone, acceptedLegalVersion: 'draft-1' });
    const res = await call('POST', '/auth/verify', undefined, { phone, code: codes.get(phone) });
    const token: string = res.body.token;
    if (name) await call('PATCH', '/me', token, { name });
    return { token, phone, id: res.body.me.id as string };
  }

  interface MasterOptions {
    name?: string;
    services?: Partial<ServiceBody>[];
    schedule?: WorkingInterval[];
    settings?: object;
    publish?: boolean;
    /** Ready-made rows without files; the upload itself has its own test. */
    photos?: { category: CategoryCode; tags: string[] }[];
  }

  async function createMaster(o: MasterOptions = {}) {
    const user = await signIn(null);
    await call('PUT', '/master', user.token, {
      name: o.name ?? 'Алина Соколова',
      cityId: city.id,
      about: '',
      phone: null,
      languages: ['me', 'ru'],
      hotDiscount: false,
      address: 'Улица 1, квартира 2',
      location: null,
      kidsAllowed: false,
      parking: false,
      sterileTools: false,
      manualConfirmation: false,
      ...o.settings,
    });
    for (const s of o.services ?? [{}]) {
      await call('POST', '/master/services', user.token, {
        category: 'nails',
        title: 'Маникюр с гель-лаком',
        priceMinor: 190_000,
        durationMin: 90,
        ...s,
      });
    }
    const everyDay = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, start: '10:00', end: '19:00' }));
    await call('PUT', '/master/schedule', user.token, { intervals: o.schedule ?? everyDay });
    const created = await call('GET', '/master', user.token);
    const photos =
      o.photos ?? Array.from({ length: 3 }, () => ({ category: 'nails' as const, tags: ['Френч'] }));
    for (const [i, photo] of photos.entries()) {
      await db
        .insertInto('works')
        .values({
          ...photo,
          master_id: created.body.id,
          photo_key: randomUUID(),
          width: 100,
          height: 100,
          caption: '',
          created_at: new Date(+START - i * 60_000),
        })
        .execute();
    }
    await call('POST', '/master/submit', user.token);
    const { body } = await call('GET', '/master', user.token);
    if (o.publish ?? true) {
      await db.updateTable('masters').set({ status: 'published' }).where('id', '=', body.id).execute();
    }
    return {
      token: user.token,
      userId: user.id,
      id: body.id as string,
      slug: body.slug as string,
      serviceId: body.services[0]?.id as string,
      services: body.services as { id: string }[],
    };
  }

  return {
    app,
    ctx,
    db,
    codes,
    cityId: city.id,
    call,
    signIn,
    createMaster,
    setNow: (at: Date | string) => void (now = new Date(at)),
    book: (
      token: string,
      service: string | string[],
      startsAt: string,
      idempotencyKey: string = randomUUID(),
    ) =>
      call('POST', '/bookings', token, {
        serviceIds: [service].flat(),
        startsAt,
        idempotencyKey,
      }),
    async close() {
      await app.close();
      await db.destroy();
      await rm(photoDir, { recursive: true });
      await sql.raw(`drop database ${name}`).execute(admin);
      await admin.destroy();
    },
  };
}
export type Harness = Awaited<ReturnType<typeof createHarness>>;

/** An instant on the test city's clock (UTC+3). */
export const at = (date: string, time: string) => new Date(`${date}T${time}:00+03:00`).toISOString();
