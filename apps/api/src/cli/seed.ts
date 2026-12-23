/** Fills a development or demonstration database with made-up masters. */
import { randomUUID } from 'node:crypto';
import {
  type CategoryCode,
  type LanguageCode,
  needsDocuments,
  SERVICE_TITLES,
  WORK_TAGS,
} from '@beauty/contract';
import sharp from 'sharp';
import { createDb } from '../db';
import { addDays, atTime, toLocalDate, weekdayOf } from '../domain/time';
import { loadEnv } from '../env';
import { processPhoto } from '../photos';
import { makeSlug } from '../services/masters';
import { createStorage } from '../storage';

const env = loadEnv();
if (env.NODE_ENV === 'production' && !env.DEMO_CODE) throw new Error('Demo data is not for production');
const db = createDb(env.DATABASE_URL, 1);
if (await db.selectFrom('masters').select('id').executeTakeFirst()) {
  console.log('The database already has data, nothing to do');
  process.exit(0);
}

/** Minutes and a factor to the master's base price, in the order of SERVICE_TITLES. */
const SERVICES: Record<CategoryCode, [factor: number, minutes: number][]> = {
  nails: [[1, 90], [0.6, 50], [1.7, 150], [1.3, 100]],
  lashes: [[1, 100], [1.25, 120], [0.9, 60]],
  brows: [[1, 50], [1.4, 60], [0.6, 25]],
  pmu: [[1, 120], [1.1, 150]],
  inj: [[1, 60], [0.7, 45]],
  hair: [[1, 80], [2.1, 150], [0.65, 50]],
  makeup: [[1, 60], [1.3, 80], [2.6, 150]],
  skin: [[1, 80], [0.85, 60], [0.35, 30]],
  massage: [[1, 50], [1.7, 90], [0.9, 45]],
  laser: [[1, 50], [0.4, 20]],
  tattoo: [[1, 60], [2.5, 180]],
}; // prettier-ignore

type DemoMaster = [
  name: string,
  category: CategoryCode,
  priceEuro: number,
  second: [CategoryCode, number] | null,
  address: string,
  /** k: kids, p: parking, s: sterile tools */
  features: string,
  languages: string,
  hotDiscount: boolean,
  lat: number,
  lng: number,
];
/** The same invented people as in the approved mockup. */
const MASTERS: DemoMaster[] = [
  ['Milica Vuković', 'nails', 25, ['brows', 20], 'Mediteranska 18', 'kp', 'me ru en', true, 42.28323, 18.83696],
  ['Ana Popović', 'lashes', 35, ['brows', 22], 'Topliški put 41', 'p', 'me en it', false, 42.29063, 18.82522],
  ['Jelena Radović', 'brows', 20, null, 'Slovenska obala 27', 'ks', 'me ru', true, 42.28456, 18.84185],
  ['Maja Đurović', 'hair', 35, ['makeup', 40], 'Velji Vinogradi 63', 'ps', 'me en', true, 42.29040, 18.84640],
  ['Teodora Perović', 'makeup', 45, null, 'Bečići, Jadranski put 92', 's', 'me ru en de', false, 42.28356, 18.87173],
  ['Ivana Nikolić', 'skin', 45, ['massage', 35], '22. novembra 14', 'ps', 'me ru uk', true, 42.28496, 18.83744],
  ['Sara Marković', 'nails', 22, ['lashes', 28], 'Rozino, Mainski put 70', 'k', 'me en', true, 42.29181, 18.84255],
  ['Jovana Bošković', 'massage', 35, null, 'Stari grad 9', 's', 'me en de fr', false, 42.27861, 18.83779],
  ['Amina Hodžić', 'nails', 30, null, 'Bečići, Jadranski put 33', 'ps', 'me ru tr', false, 42.28343, 18.86514],
  ['Nina Kovačević', 'hair', 25, null, 'Trg Sunca 2', 'k', 'me', false, 42.28800, 18.83948],
  ['Anđela Vujović', 'lashes', 30, null, 'Rozino, Prva proleterska 45', 'ks', 'me ru uk en', true, 42.29009, 18.83447],
  ['Lejla Ramović', 'makeup', 40, ['brows', 20], 'Popa Jola Zeca 16', 'kp', 'me en tr', false, 42.28923, 18.84029],
  ['Tijana Jovanović', 'skin', 40, null, 'Žrtava fašizma 11', 'ks', 'me ru en', true, 42.29340, 18.84675],
  ['Marija Šćepanović', 'massage', 30, null, 'Dositejeva 5', 'kp', 'me en', true, 42.28731, 18.83648],
  ['Katarina Vukčević', 'pmu', 150, ['brows', 25], 'Stari grad 21', 's', 'me en it', false, 42.27810, 18.83840],
  ['Milena Kaluđerović', 'pmu', 130, null, 'Rozino, Mainski put 12', 'ps', 'me ru en', false, 42.29373, 18.84330],
  ['Tamara Lazović', 'inj', 200, null, 'Slovenska obala 10', 'ps', 'me ru en', false, 42.28534, 18.84606],
  ['Dragana Ivanović', 'inj', 180, null, 'Topliški put 8', 's', 'me ru uk', false, 42.29126, 18.82354],
  ['Bojana Raičević', 'laser', 80, null, 'Popa Jola Zeca 3', 'ps', 'me en', false, 42.28944, 18.83971],
  ['Nađa Mitrović', 'laser', 70, null, 'Velji Vinogradi 20', 'p', 'me de en', false, 42.28980, 18.84721],
  ['Lena Radonjić', 'tattoo', 60, null, 'Stari grad 34', 's', 'me ru en', false, 42.27810, 18.83729],
  ['Iva Stanišić', 'tattoo', 50, null, 'Slovenska obala 52', 'ps', 'me en pl', false, 42.28572, 18.85064],
  ['Sanja Vujačić', 'inj', 190, null, 'Mainski put 21', 's', 'me ru en', false, 42.28946, 18.84135],
]; // prettier-ignore
const REVIEWS: [string, string, number][] = [
  ['Marina', 'Приняли вовремя, чисто и спокойно.', 5],
  ['Katarina', 'Сделали ровно как на картинке.', 5],
  ['Lana', 'Всё аккуратно, цена как в приложении.', 4],
];

const city = await db.selectFrom('cities').selectAll().where('name', '=', 'Budva').executeTakeFirstOrThrow();
const zone = city.timezone;
const today = toLocalDate(new Date(), zone);

const { photos } = createStorage(env, db);
const PALETTES = [
  ['#e9a3b5', '#c2274d', '#fbe3ea'],
  ['#8fb6c9', '#2c3e63', '#e8f3f7'],
  ['#d8b4e0', '#5e2045', '#f5e9f8'],
  ['#f0c08a', '#a8462f', '#fdf0df'],
  ['#a5c3a7', '#3d6b45', '#edf5ed'],
] as const;

/** An abstract picture instead of somebody's real work. */
function demoPicture(seed: number): Buffer {
  const [back, main, light] = PALETTES[seed % PALETTES.length]!;
  const petals = Array.from({ length: 5 + (seed % 4) }, (_, i, all = 5 + (seed % 4)) => {
    const angle = (360 / all) * i + seed * 13;
    return `<ellipse cx="500" cy="300" rx="${90 + (seed % 3) * 20}" ry="190" fill="${i % 2 ? main : light}" opacity="0.85" transform="rotate(${angle} 500 500)"/>`;
  }).join('');
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000"><rect width="1000" height="1000" fill="${back}"/><circle cx="820" cy="180" r="260" fill="${light}" opacity="0.4"/>${petals}<circle cx="500" cy="500" r="80" fill="${back}"/></svg>`,
  );
}

let phone = 38267555000;
const addUser = async (name: string) =>
  (
    await db
      .insertInto('users')
      .values({ phone: `+${phone++}`, name })
      .returning('id')
      .executeTakeFirstOrThrow()
  ).id;
const clients = await Promise.all(REVIEWS.map(([name]) => addUser(name)));

for (const [index, demo] of MASTERS.entries()) {
  const [name, category, price, second, address, features, languages, hotDiscount, lat, lng] = demo;
  const offers: [CategoryCode, number][] = second ? [[category, price], second] : [[category, price]];
  const { id: masterId } = await db
    .insertInto('masters')
    .values({
      user_id: await addUser(name),
      city_id: city.id,
      slug: makeSlug(name),
      status: 'published',
      name,
      about: 'Выдуманный мастер для проверки приложения.',
      address,
      contact_phone: `+38267555${String(101 + index * 7)}`,
      languages: languages.split(' ') as LanguageCode[],
      hot_discount: hotDiscount,
      documents_status: needsDocuments(category) ? 'verified' : 'none',
      lat,
      lng,
      kids_allowed: features.includes('k'),
      parking: features.includes('p'),
      sterile_tools: features.includes('s'),
      manual_confirmation: index % 9 === 8,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  const services = await db
    .insertInto('services')
    .values(
      offers.flatMap(([code, base]) =>
        SERVICES[code].map(([factor, minutes], i) => ({
          master_id: masterId,
          category: code,
          title: SERVICE_TITLES[code][i]!,
          price_minor: Math.round(base * factor) * 100,
          currency: city.currency,
          duration_min: minutes,
        })),
      ),
    )
    .returningAll()
    .execute();
  const dayOff = 1 + (index % 7);
  await db
    .insertInto('working_hours')
    .values(
      [1, 2, 3, 4, 5, 6, 7]
        .filter((weekday) => weekday !== dayOff)
        .flatMap((weekday) => [
          { master_id: masterId, weekday, start_minute: 10 * 60, end_minute: 14 * 60 },
          { master_id: masterId, weekday, start_minute: 15 * 60, end_minute: 20 * 60 },
        ]),
    )
    .execute();

  const works = offers.flatMap(([code]) =>
    WORK_TAGS[code].slice(0, second ? 2 : 3).map((tag) => ({ code, tag })),
  );
  for (const [i, { code, tag }] of works.entries()) {
    const key = randomUUID();
    const png = await sharp(demoPicture(index * 3 + i))
      .png()
      .toBuffer();
    const photo = await processPhoto(png);
    await photos.save(key, 'large', photo.large);
    await photos.save(key, 'small', photo.small);
    await db
      .insertInto('works')
      .values({
        master_id: masterId,
        photo_key: key,
        width: photo.width,
        height: photo.height,
        category: code,
        tags: [tag],
        caption: 'Рисунок вместо фото, чтобы проверить ленту.',
        created_at: new Date(Date.now() - (i * MASTERS.length + index) * 3_600_000),
      })
      .execute();
  }

  // Reviews need finished visits, so each one gets a visit in the past. Some upcoming days are busy.
  const service = services[0]!;
  const visits = [-9, -6, -3, 1, 2].map((offset, i) => ({
    date: addDays(today, offset),
    review: REVIEWS[i],
    i,
  }));
  for (const { date, review, i } of visits) {
    if (!review && weekdayOf(date) === dayOff) continue;
    const startsAt = atTime(date, i % 2 ? '16:00' : '11:00', zone);
    const { id: bookingId } = await db
      .insertInto('bookings')
      .values({
        master_id: masterId,
        client_id: clients[i % clients.length]!,
        status: review ? 'completed' : 'confirmed',
        starts_at: startsAt,
        ends_at: new Date(+startsAt + service.duration_min * 60_000),
        price_minor: service.price_minor,
        currency: city.currency,
        created_by: clients[i % clients.length]!,
        idempotency_key: randomUUID(),
        created_at: new Date(+startsAt - 86_400_000 * 5),
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    await db
      .insertInto('booking_services')
      .values({
        booking_id: bookingId,
        position: 0,
        service_id: service.id,
        title: service.title,
        category: service.category,
        price_minor: service.price_minor,
        duration_min: service.duration_min,
      })
      .execute();
    if (!review) continue;
    await db
      .insertInto('reviews')
      .values({
        booking_id: bookingId,
        master_id: masterId,
        author_id: clients[i]!,
        quality: review[2],
        cleanliness: 5,
        punctuality: index % 3 === 0 ? 5 : 4,
        price_matched: true,
        body: review[1],
        created_at: new Date(+startsAt + 86_400_000),
      })
      .execute();
  }
}
// Some cancelled visits, so that there is discounted time to look at.
const cancelled = await db
  .updateTable('bookings')
  .set({ status: 'cancelled_by_client', cancelled_at: new Date() })
  .where('status', '=', 'confirmed')
  .where('starts_at', '>', new Date())
  .where('starts_at', '<', atTime(addDays(today, 2), '00:00', zone))
  .where('master_id', 'in', db.selectFrom('masters').select('id').where('hot_discount', '=', true))
  .returning('id')
  .execute();
console.log(`Discounted times: ${cancelled.length}`);
console.log(`Added ${MASTERS.length} demo masters`);
await db.destroy();
