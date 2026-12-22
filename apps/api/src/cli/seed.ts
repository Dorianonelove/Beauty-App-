/** Fills a development database with made-up masters. Never runs in production. */
import { randomUUID } from 'node:crypto';
import { type CategoryCode, WORK_TAGS } from '@beauty/contract';
import sharp from 'sharp';
import { createDb } from '../db';
import { addDays, atTime, toLocalDate, weekdayOf } from '../domain/time';
import { loadEnv } from '../env';
import { diskStorage, processPhoto } from '../photos';
import { makeSlug } from '../services/masters';

const env = loadEnv();
if (env.NODE_ENV === 'production') throw new Error('Demo data is not for production');
const db = createDb(env.DATABASE_URL, 1);
if (await db.selectFrom('cities').select('id').executeTakeFirst()) {
  console.log('The database already has data, nothing to do');
  process.exit(0);
}

type Service = [title: string, factor: number, minutes: number];
const SERVICES: Record<CategoryCode, Service[]> = {
  nails: [['Маникюр с гель-лаком', 1, 90], ['Маникюр без покрытия', 0.6, 50], ['Наращивание ногтей', 1.7, 150]],
  lashes: [['Классическое наращивание', 1, 100], ['Объём 2D', 1.25, 120], ['Ламинирование ресниц', 0.9, 60]],
  brows: [['Коррекция и окрашивание', 1, 50], ['Ламинирование бровей', 1.4, 60], ['Только коррекция', 0.6, 25]],
  makeup: [['Дневной макияж', 1, 60], ['Вечерний макияж', 1.3, 80]],
  skin: [['Чистка лица', 1, 80], ['Уход с увлажнением', 0.85, 60]],
  hair: [['Стрижка с укладкой', 1, 80], ['Окрашивание в один тон', 2.1, 150], ['Укладка', 0.65, 50]],
  massage: [['Массаж спины', 1, 50], ['Общий массаж', 1.7, 90], ['Массаж лица', 0.9, 45]],
}; // prettier-ignore

/** name, category, price in roubles, district, features (k: kids, p: parking, s: sterile), lat, lng */
const MASTERS: [string, CategoryCode, number, string, string, number, number][] = [
  ['Алина Соколова', 'nails', 1900, 'Центр', 'kp', 55.791, 49.118],
  ['Мария Белова', 'lashes', 2200, 'Центр', 'p', 55.787, 49.127],
  ['Камила Юсупова', 'brows', 1500, 'Парк', 'ks', 55.802, 49.13],
  ['Дарья Ким', 'hair', 2600, 'Набережная', 'ps', 55.798, 49.105],
  ['София Орлова', 'makeup', 3000, 'Центр', 's', 55.784, 49.112],
  ['Елена Маркова', 'skin', 3400, 'Парк', 'ps', 55.805, 49.138],
  ['Диана Аванесян', 'nails', 1700, 'Вокзал', 'k', 55.786, 49.1],
  ['Вера Лис', 'massage', 2400, 'Центр', 's', 55.793, 49.122],
  ['Айгерим Садыкова', 'nails', 2300, 'Набережная', 'ps', 55.8, 49.102],
  ['Нина Гай', 'lashes', 1800, 'Вокзал', 'ks', 55.788, 49.097],
];
const REVIEWS: [string, string, number][] = [
  ['Марина', 'Пришла вовремя, приняли сразу. Чисто и спокойно.', 5],
  ['Аида', 'Сделали ровно как на картинке, которую я показала.', 5],
  ['Настя', 'Результат понравился, но кабинет нашла не сразу.', 4],
];

const zone = 'Europe/Moscow';
const today = toLocalDate(new Date(), zone);
const city = await db
  .insertInto('cities')
  .values({ name: 'Казань', timezone: zone, currency: 'RUB', is_active: true })
  .returning('id')
  .executeTakeFirstOrThrow();

const photos = diskStorage(env.PHOTO_DIR);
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

let phone = 70000000000;
const addUser = async (name: string) =>
  (
    await db
      .insertInto('users')
      .values({ phone: `+${phone++}`, name })
      .returning('id')
      .executeTakeFirstOrThrow()
  ).id;
const clients = await Promise.all(REVIEWS.map(([name]) => addUser(name)));

for (const [index, [name, category, price, district, features, lat, lng]] of MASTERS.entries()) {
  const { id: masterId } = await db
    .insertInto('masters')
    .values({
      user_id: await addUser(name),
      city_id: city.id,
      slug: makeSlug(name),
      status: 'published',
      name,
      about: 'Выдуманный мастер для проверки приложения.',
      district,
      address: `Примерная улица, ${index + 1}`,
      lat,
      lng,
      kids_allowed: features.includes('k'),
      parking: features.includes('p'),
      sterile_tools: features.includes('s'),
      manual_confirmation: index % 5 === 4,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  const services = await db
    .insertInto('services')
    .values(
      SERVICES[category].map(([title, factor, minutes]) => ({
        master_id: masterId,
        category,
        title,
        price_minor: Math.round((price * factor) / 50) * 5000,
        currency: 'RUB',
        duration_min: minutes,
      })),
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

  for (const [i, tag] of WORK_TAGS[category].slice(0, 3).entries()) {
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
        category,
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
        service_id: service.id,
        client_id: clients[i % clients.length]!,
        status: review ? 'completed' : 'confirmed',
        starts_at: startsAt,
        ends_at: new Date(+startsAt + service.duration_min * 60_000),
        service_title: service.title,
        category,
        price_minor: service.price_minor,
        currency: 'RUB',
        created_by: clients[i % clients.length]!,
        idempotency_key: randomUUID(),
        created_at: new Date(+startsAt - 86_400_000 * 5),
      })
      .returning('id')
      .executeTakeFirstOrThrow();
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
console.log(`Added ${MASTERS.length} demo masters`);
await db.destroy();
