import { z } from 'zod';
import { type CategoryCode, categoryCode, localDate, minorUnits } from './common';

export const WORK_TAGS = {
	nails: ['Френч', 'Блёстки', 'Однотонный', 'Дизайн', 'Наращивание ногтей', 'Педикюр с покрытием'],
	pedicure: ['Педикюр с покрытием', 'Френч', 'Дизайн', 'Однотонный'],
	lashes: ['Классика', 'Объём', 'Ламинирование ресниц'],
	brows: ['Ламинирование бровей', 'Окрашивание', 'Только коррекция'],
	pmu: ['Перманент бровей', 'Перманент губ'],
	inj: ['Увеличение губ', 'Биоревитализация'],
	hair: ['Локоны', 'Каре', 'Окрашивание', 'Укладка'],
	makeup: ['Дневной', 'Вечерний', 'Губы'],
	skin: ['Чистка', 'Уход'],
	massage: ['Массаж спины', 'Общий массаж', 'Массаж лица'],
	laser: ['Лазерная эпиляция ног', 'Лазерная эпиляция подмышек'],
	tattoo: ['Мини-татуировка', 'Татуировка по эскизу'],
} as const satisfies Record<CategoryCode, readonly string[]>;

export const MIN_PHOTOS = 3;
export const MAX_PHOTOS = 100;
export const UPLOAD_MAX_SIDE = 1600;

export const photo = z.object({
	large: z.string(),
	small: z.string(),
	width: z.int(),
	height: z.int(),
});
export type Photo = z.infer<typeof photo>;

export const work = z.object({
	id: z.uuid(),
	photo,
	category: categoryCode,
	tags: z.array(z.string()),
	caption: z.string(),
	date: localDate,
	likes: z.int(),
	liked: z.boolean(),
	saved: z.boolean(),
	master: z.object({
		id: z.uuid(),
		name: z.string(),
		address: z.string(),
		rating: z.number().nullable(),
		priceFromMinor: minorUnits.nullable(),
		currency: z.string(),
	}),
});
export type Work = z.infer<typeof work>;

export const feedQuery = z.object({
	cityId: z.uuid(),
	category: categoryCode.optional(),
	cursor: z.string().max(100).optional(),
	limit: z.coerce.number<number>().int().min(1).max(50).default(20),
});
export type FeedQuery = z.input<typeof feedQuery>;
export const feedResponse = z.object({ items: z.array(work), nextCursor: z.string().nullable() });
export type FeedResponse = z.infer<typeof feedResponse>;
export const worksResponse = z.object({ items: z.array(work) });

export const newWorkBody = z
	.object({
		/** A JPEG, PNG or WebP picture. The server re-encodes it and drops all metadata. */
		imageBase64: z.string().min(100).max(8_000_000),
		category: categoryCode,
		tags: z.array(z.string().max(40)).min(1).max(5),
		caption: z.string().trim().max(300),
	})
	.refine((v) => new Set(v.tags).size === v.tags.length, 'tags must be unique')
	.refine(
		(v) => v.tags.every((t) => (WORK_TAGS[v.category] as readonly string[]).includes(t)),
		'unknown tag for this category',
	);
export type NewWorkBody = z.infer<typeof newWorkBody>;

export const photoParams = z.object({ key: z.uuid(), size: z.enum(['large', 'small']) });
