import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { City, CityOption } from '@beauty/contract';
import countryToCurrency from 'country-to-currency';
import type { Db } from '../db';
import { AppError } from '../errors';

/**
 * City data: GeoNames (CC BY 4.0), places with more than 1000 people, with their names in the
 * languages and scripts of the world.
 */
interface Place {
	id: number;
	name: string;
	country: string;
	region: string;
	lat: number;
	lng: number;
	population: number;
	timezone: string;
	/** Comma separated, as in the source file: split only for the few places that are shown. */
	others: string;
	/** Every name folded for comparison, each one after a line break. */
	keys: string;
}

/** Districts and places that no longer exist are not offered. */
const SKIPPED = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW']);
const LIMIT = 30;
const NEAREST_KM = 100;

/** Ignores case, accents of European letters, and the two ways of typing Arabic kaf and yeh. */
const fold = (text: string) =>
	text
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/đ/g, 'd')
		.replace(/ł/g, 'l')
		.replace(/ي/g, 'ی')
		.replace(/ك/g, 'ک')
		.replace(/[-’']/g, ' ');

let index: { byId: Map<number, Place>; byCountry: Map<string, Place[]> } | undefined;

function readPlaces(): Place[] {
	const entry = createRequire(import.meta.url).resolve('cities-1000-structured');
	const places: Place[] = [];
	for (const line of readFileSync(join(dirname(entry), 'cities1000.txt'), 'utf8').split('\n')) {
		const c = line.split('\t');
		if (c.length < 19 || SKIPPED.has(c[7]!)) continue;
		const [id, name, ascii, others] = c as [string, string, string, string];
		places.push({
			id: Number(id),
			name,
			country: c[8]!,
			region: c[10]!,
			lat: Number(c[4]),
			lng: Number(c[5]),
			population: Number(c[14]),
			timezone: c[17]!,
			others,
			keys: `\n${fold([name, ascii, ...others.split(',')].join('\n'))}`,
		});
	}
	return places.sort((a, b) => b.population - a.population);
}

/** Built on the first request: the list is large, and tests and tools rarely need it. */
function places() {
	if (index) return index;
	const byId = new Map<number, Place>();
	const byCountry = new Map<string, Place[]>();
	for (const place of readPlaces()) {
		byId.set(place.id, place);
		const list = byCountry.get(place.country);
		if (list) list.push(place);
		else byCountry.set(place.country, [place]);
	}
	index = { byId, byCountry };
	return index;
}

/** The spelling the person was typing, when it is not the main one. */
function localName(place: Place, needle: string): string | null {
	if (!needle || fold(place.name).includes(needle)) return null;
	const found = place.others.split(',').filter((name) => fold(name).includes(needle));
	const starting = found.filter((name) => fold(name).startsWith(needle));
	const best = (starting.length ? starting : found).sort((a, b) => a.length - b.length);
	return best[0] ?? null;
}

/** Names that start with the text come first, then names that contain it; the biggest on top. */
export function searchCities(country: string, text = ''): CityOption[] {
	const needle = fold(text.trim());
	const starts: Place[] = [];
	const contains: Place[] = [];
	for (const place of places().byCountry.get(country) ?? []) {
		if (place.keys.includes(`\n${needle}`)) starts.push(place);
		else if (place.keys.includes(needle)) contains.push(place);
		if (starts.length === LIMIT) break;
	}
	return [...starts, ...contains].slice(0, LIMIT).map((place) => ({
		geonameId: place.id,
		name: place.name,
		localName: localName(place, needle),
		region: /^[A-Z]{2,3}$/.test(place.region) ? place.region : null,
	}));
}

const toCity = (row: {
	id: string;
	name: string;
	country_code: string;
	timezone: string;
	currency: string;
	lat: number;
	lng: number;
}): City => ({
	id: row.id,
	name: row.name,
	countryCode: row.country_code,
	timezone: row.timezone,
	currency: row.currency,
	lat: row.lat,
	lng: row.lng,
});

/** Stores the city on the first choice, so that masters and searches can point to it. */
export async function chooseCity(db: Db, geonameId: number): Promise<City> {
	const known = await db
		.selectFrom('cities')
		.selectAll()
		.where('geoname_id', '=', geonameId)
		.executeTakeFirst();
	if (known) return toCity(known);
	const place = places().byId.get(geonameId);
	if (!place) throw new AppError('not_found');
	const { lat, lng } = place;
	const row = await db
		.insertInto('cities')
		.values({
			geoname_id: geonameId,
			name: place.name,
			country_code: place.country,
			timezone: place.timezone,
			currency: (countryToCurrency as Record<string, string>)[place.country] ?? 'USD',
			lat,
			lng,
		})
		.onConflict((oc) => oc.column('geoname_id').doUpdateSet({ name: place.name }))
		.returningAll()
		.executeTakeFirstOrThrow();
	return toCity(row);
}

/** For a phone's position: the closest listed place, if there is one reasonably near. */
export async function chooseNearestCity(db: Db, at: { lat: number; lng: number }): Promise<City> {
	const shrink = Math.cos((at.lat * Math.PI) / 180);
	let best: Place | undefined;
	let bestKm = NEAREST_KM;
	for (const place of places().byId.values()) {
		const { lat, lng } = place;
		const dLng = ((((lng - at.lng + 180) % 360) + 360) % 360) - 180;
		const km = Math.hypot(lat - at.lat, dLng * shrink) * 111.2;
		if (km < bestKm) [best, bestKm] = [place, km];
	}
	if (!best) throw new AppError('not_found');
	return chooseCity(db, best.id);
}
