import {
	CATEGORY_NAMES,
	type CatalogResponse,
	type catalogQuery,
	type CategoryCode,
	DOCUMENT_CATEGORIES,
	type HotOffer,
	type hotQuery,
	type MasterCard,
	type MasterProfile,
	needsDocuments,
	type OfferedSlot,
	type Review,
	type Service,
	discounted,
} from '@beauty/contract';
import { sql } from 'kysely';
import type { z } from 'zod';
import type { Context } from '../context';
import type { Db } from '../db';
import type { ServiceRow } from '../db/types';
import { addDays, toLocalDate } from '../domain/time';
import { AppError } from '../errors';
import { nextSlots, type Upcoming } from './availability';
import { loadCovers } from './photo-links';
import { getSettings } from './settings';

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

export const toService = (s: ServiceRow): Service => ({
	id: s.id,
	category: s.category,
	title: s.title,
	priceMinor: s.price_minor,
	currency: s.currency,
	durationMin: s.duration_min,
});

export const documentsInOrder = sql<boolean>`(masters.documents_status = 'verified' or not exists (
	select 1 from services s
	where s.master_id = masters.id and s.archived_at is null
		and s.category::text in (${sql.join(DOCUMENT_CATEGORIES)})
))`;

/** Only checked masters whose owner is neither blocked nor deleted are ever visible to clients. */
export const publishedMasters = (db: Db) =>
	db
		.selectFrom('masters')
		.innerJoin('cities', 'cities.id', 'masters.city_id')
		.innerJoin('users', 'users.id', 'masters.user_id')
		.selectAll('masters')
		.select(['cities.timezone', 'cities.currency'])
		.where('masters.status', '=', 'published')
		.where('users.blocked_at', 'is', null)
		.where('users.deleted_at', 'is', null)
		.where(documentsInOrder);

type PublishedMaster = Awaited<ReturnType<ReturnType<typeof publishedMasters>['execute']>>[number];
interface Point {
	lat: number;
	lng: number;
}
const toLocation = (m: { lat: number | null; lng: number | null }): Point | null =>
	m.lat !== null && m.lng !== null ? { lat: m.lat, lng: m.lng } : null;
const pointOf = (q: { lat?: number | undefined; lng?: number | undefined }): Point | undefined =>
	q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : undefined;

function distanceKm(
	from: Point | undefined,
	master: { lat: number | null; lng: number | null },
): number | null {
	if (!from || master.lat === null || master.lng === null) return null;
	const rad = (deg: number) => (deg * Math.PI) / 180;
	const lat = rad(master.lat);
	const lng = rad(master.lng);
	const h =
		Math.sin((lat - rad(from.lat)) / 2) ** 2 +
		Math.cos(rad(from.lat)) * Math.cos(lat) * Math.sin((lng - rad(from.lng)) / 2) ** 2;
	return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 10) / 10;
}

async function loadServices(db: Db, masterIds: string[]): Promise<Map<string, ServiceRow[]>> {
	const result = new Map<string, ServiceRow[]>(masterIds.map((id) => [id, []]));
	if (masterIds.length === 0) return result;
	const rows = await db
		.selectFrom('services')
		.selectAll()
		.where('master_id', 'in', masterIds)
		.where('archived_at', 'is', null)
		.orderBy('created_at')
		.execute();
	for (const r of rows) result.get(r.master_id)!.push(r);
	return result;
}

interface Scores {
	count: number;
	quality: number;
	cleanliness: number;
	punctuality: number;
}

export async function loadScores(db: Db, masterIds: string[]): Promise<Map<string, Scores>> {
	if (masterIds.length === 0) return new Map();
	const rows = await db
		.selectFrom('reviews')
		.select([
			'master_id',
			sql<number>`count(*)::int`.as('count'),
			sql<number>`avg(quality)::float8`.as('quality'),
			sql<number>`avg(cleanliness)::float8`.as('cleanliness'),
			sql<number>`avg(punctuality)::float8`.as('punctuality'),
		])
		.where('master_id', 'in', masterIds)
		.where('hidden_at', 'is', null)
		.groupBy('master_id')
		.execute();
	return new Map(rows.map((r) => [r.master_id, r]));
}

export const averageScore = (s: Scores | undefined) =>
	s ? (s.quality + s.cleanliness + s.punctuality) / 3 : null;

interface CardOptions {
	category?: CategoryCode | undefined;
	price?: { min: number; max: number } | undefined;
	viewerId?: string | undefined;
	from?: Point | undefined;
	titles?: ReadonlySet<string> | undefined;
	on?: string | undefined;
}

interface BuiltCard {
	card: MasterCard;
	services: ServiceRow[];
	relevant: ServiceRow[];
	hot: OfferedSlot | null;
	freeOn: boolean;
}

async function buildCards(
	ctx: Context,
	masters: PublishedMaster[],
	{ category, price, from, viewerId, titles, on }: CardOptions = {},
): Promise<BuiltCard[]> {
	const { db } = ctx;
	const ids = masters.map((m) => m.id);
	const [services, covers, scores, { rules }] = await Promise.all([
		loadServices(db, ids),
		loadCovers(db, ids),
		loadScores(db, ids),
		getSettings(db),
	]);
	const relevant = new Map(
		masters.map((m) => [
			m.id,
			services
				.get(m.id)!
				.filter(
					(s) =>
						(!category || s.category === category) &&
						(!titles || titles.has(s.title)) &&
						(!price || (s.price_minor >= price.min && s.price_minor <= price.max)),
				)
				.sort((a, b) => a.price_minor - b.price_minor),
		]),
	);
	const bookable = masters.filter((m) => relevant.get(m.id)!.length > 0);

	const slots = new Map<string, Upcoming>();
	for (const zone of new Set(bookable.map((m) => m.timezone))) {
		const group = bookable
			.filter((m) => m.timezone === zone)
			.map((m) => ({
				id: m.id,
				durationMin: Math.min(...relevant.get(m.id)!.map((s) => s.duration_min)),
			}));
		for (const [id, slot] of await nextSlots(db, group, { zone, rules, now: ctx.now(), viewerId, on }))
			slots.set(id, slot);
	}

	return bookable.map((m) => {
		const own = services.get(m.id)!;
		const score = scores.get(m.id);
		const matching = relevant.get(m.id)!;
		const cheapest = matching[0]!;
		return {
			services: own,
			relevant: matching,
			hot: slots.get(m.id)?.hot ?? null,
			freeOn: slots.get(m.id)?.freeOn ?? false,
			card: {
				id: m.id,
				slug: m.slug,
				name: m.name,
				categories: [...new Set(own.map((s) => s.category))],
				address: m.address,
				location: toLocation(m),
				languages: m.languages,
				documentsVerified:
					m.documents_status === 'verified' && own.some((s) => needsDocuments(s.category)),
				rating: averageScore(score),
				reviewCount: score?.count ?? 0,
				distanceKm: distanceKm(from, m),
				priceFromMinor: cheapest.price_minor,
				matchedService:
					price || titles ? { title: cheapest.title, priceMinor: cheapest.price_minor } : null,
				currency: m.currency,
				kidsAllowed: m.kids_allowed,
				parking: m.parking,
				sterileTools: m.sterile_tools,
				nextSlot: slots.get(m.id)?.next ?? null,
				cover: covers.get(m.id) ?? null,
			},
		};
	});
}

const SORTS: Record<z.output<typeof catalogQuery>['sort'], (a: MasterCard, b: MasterCard) => number> = {
	rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviewCount - a.reviewCount,
	distance: (a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) || 0,
	price: (a, b) => a.priceFromMinor - b.priceFromMinor,
};

async function priceCeiling(db: Db, cityId: string): Promise<number> {
	const row = await db
		.selectFrom('services')
		.innerJoin('masters', 'masters.id', 'services.master_id')
		.select((eb) => eb.fn.max('services.price_minor').as('top'))
		.where('masters.city_id', '=', cityId)
		.where('masters.status', '=', 'published')
		.executeTakeFirst();
	return row?.top ?? 0;
}

async function todayIn(ctx: Context, cityId: string): Promise<string> {
	const city = await ctx.db
		.selectFrom('cities')
		.select('timezone')
		.where('id', '=', cityId)
		.executeTakeFirst();
	if (!city) throw new AppError('not_found');
	return toLocalDate(ctx.now(), city.timezone);
}

/**
 * Loads one city and filters in memory: "free soon" depends on the computed calendar, not on a
 * column. That is a few hundred rows at launch; see the README before growing past ~2000 masters.
 */
export async function searchCatalog(
	ctx: Context,
	q: z.output<typeof catalogQuery>,
	viewerId?: string,
): Promise<CatalogResponse> {
	const today = await todayIn(ctx, q.cityId);
	const tomorrow = addDays(today, 1);

	let query = publishedMasters(ctx.db).where('masters.city_id', '=', q.cityId);
	if (q.kidsAllowed) query = query.where('masters.kids_allowed', '=', true);
	if (q.parking) query = query.where('masters.parking', '=', true);
	if (q.sterileTools) query = query.where('masters.sterile_tools', '=', true);

	if (q.languages?.length) {
		query = query.where(sql<boolean>`masters.languages && ${q.languages}::text[]`);
	}

	const needle = q.q?.toLowerCase();
	const terms = new Set(q.terms);
	const price =
		q.minPriceMinor === undefined && q.maxPriceMinor === undefined
			? undefined
			: { min: q.minPriceMinor ?? 0, max: q.maxPriceMinor ?? Infinity };
	const options = {
		category: q.category,
		price,
		from: pointOf(q),
		viewerId,
		titles: q.titles?.length ? new Set(q.titles) : undefined,
		on: q.date,
	};
	const priceCeilingMinor = await priceCeiling(ctx.db, q.cityId);
	const found = (await buildCards(ctx, await query.execute(), options))
		.filter(({ card, services, freeOn, hot }) => {
			if (q.date && !freeOn) return false;
			if (q.discounted && !hot) return false;
			if (needle) {
				const offered = [
					...card.categories.map((c) => CATEGORY_NAMES[c]),
					...services.map((s) => s.title),
				];
				const text = [card.name, card.address, ...offered].join('\n').toLowerCase();
				if (!text.includes(needle) && !offered.some((o) => terms.has(o))) return false;
			}
			if (q.soon && !(card.nextSlot && card.nextSlot.date <= tomorrow)) return false;
			return !(q.maxDistanceKm && !(card.distanceKm !== null && card.distanceKm <= q.maxDistanceKm));
		})
		.map((x) => x.card)
		// The id makes the order stable between pages.
		.sort((a, b) => SORTS[q.sort](a, b) || a.id.localeCompare(b.id));
	return {
		today,
		total: found.length,
		items: found.slice(q.offset, q.offset + q.limit),
		priceCeilingMinor,
	};
}

export async function listHotOffers(ctx: Context, q: z.output<typeof hotQuery>, viewerId?: string) {
	const today = await todayIn(ctx, q.cityId);
	const masters = await publishedMasters(ctx.db)
		.where('masters.city_id', '=', q.cityId)
		.where('masters.hot_discount', '=', true)
		.execute();
	const cards = await buildCards(ctx, masters, {
		category: q.category,
		titles: q.titles?.length ? new Set(q.titles) : undefined,
		from: pointOf(q),
		viewerId,
	});
	const items = cards.flatMap(({ card, relevant, hot }): HotOffer[] => {
		if (!hot) return [];
		const service = relevant.reduce((a, b) => (b.duration_min < a.duration_min ? b : a));
		return [
			{
				master: {
					id: card.id,
					name: card.name,
					distanceKm: card.distanceKm,
					cover: card.cover,
					category: service.category,
				},
				slot: hot,
				service: toService(service),
				priceMinor: discounted(service.price_minor, hot.discountPercent),
			},
		];
	});
	const rating = new Map(cards.map(({ card }) => [card.id, card.rating ?? 0]));
	// Soonest first; at the same time the nearer master wins, then the better rated one.
	items.sort(
		(a, b) =>
			a.slot.startsAt.localeCompare(b.slot.startsAt) ||
			(a.master.distanceKm ?? 0) - (b.master.distanceKm ?? 0) ||
			rating.get(b.master.id)! - rating.get(a.master.id)!,
	);
	return { today, items };
}

export async function findPublished(db: Db, ref: string): Promise<PublishedMaster> {
	const master = await publishedMasters(db)
		.where(UUID.test(ref) ? 'masters.id' : 'masters.slug', '=', ref)
		.executeTakeFirst();
	if (!master) throw new AppError('not_found');
	return master;
}

export async function getMasterProfile(ctx: Context, ref: string, viewerId?: string): Promise<MasterProfile> {
	const master = await findPublished(ctx.db, ref);
	const [found] = await buildCards(ctx, [master], { viewerId });
	if (!found) throw new AppError('not_found');
	const scores = (await loadScores(ctx.db, [master.id])).get(master.id);
	return {
		...found.card,
		today: toLocalDate(ctx.now(), master.timezone),
		about: master.about,
		phone: master.contact_phone,
		services: found.services.map(toService),
		scores: scores
			? { quality: scores.quality, cleanliness: scores.cleanliness, punctuality: scores.punctuality }
			: null,
	};
}

export async function listReviews(ctx: Context, ref: string, page: { offset: number; limit: number }) {
	const master = await findPublished(ctx.db, ref);
	const visible = ctx.db
		.selectFrom('reviews')
		.innerJoin('users', 'users.id', 'reviews.author_id')
		.where('reviews.master_id', '=', master.id)
		.where('reviews.hidden_at', 'is', null);
	const { total } = await visible.select(sql<number>`count(*)::int`.as('total')).executeTakeFirstOrThrow();
	const rows = await visible
		.selectAll('reviews')
		.select('users.name as author_name')
		.orderBy('reviews.created_at', 'desc')
		.orderBy('reviews.id')
		.offset(page.offset)
		.limit(page.limit)
		.execute();
	const items = rows.map((r): Review => ({
		id: r.id,
		authorName: r.author_name?.split(' ')[0] ?? '',
		quality: r.quality,
		cleanliness: r.cleanliness,
		punctuality: r.punctuality,
		text: r.body,
		reply: r.reply,
		date: toLocalDate(r.created_at, master.timezone),
	}));
	return { total, items };
}

export async function listFavorites(ctx: Context, userId: string) {
	const masters = await publishedMasters(ctx.db)
		.innerJoin('favorites', 'favorites.master_id', 'masters.id')
		.where('favorites.user_id', '=', userId)
		.orderBy('favorites.created_at', 'desc')
		.execute();
	const zone = masters[0]?.timezone ?? 'UTC';
	return {
		today: toLocalDate(ctx.now(), zone),
		items: (await buildCards(ctx, masters, { viewerId: userId })).map((x) => x.card),
	};
}

export async function setFavorite(ctx: Context, userId: string, ref: string, on: boolean): Promise<void> {
	if (!on) {
		await ctx.db
			.deleteFrom('favorites')
			.where('user_id', '=', userId)
			.where('master_id', '=', ref)
			.execute();
		return;
	}
	const master = await findPublished(ctx.db, ref);
	await ctx.db
		.insertInto('favorites')
		.values({ user_id: userId, master_id: master.id })
		.onConflict((oc) => oc.doNothing())
		.execute();
}
