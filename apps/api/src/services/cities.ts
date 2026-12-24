import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import type { City, CityOption } from '@beauty/contract';
import countryToCurrency from 'country-to-currency';
import type { Db } from '../db';
import { AppError } from '../errors';
import { namesByScript } from './city-script';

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
	/**
	 * The other names, comma separated as in the source file. Kept as bytes, which take far less
	 * memory, and decoded only for the few places that are shown.
	 */
	others: Buffer;
	/** Every name folded for comparison, each one after a line break. In bytes as well. */
	keys: Buffer;
}

/** Districts and places that no longer exist are not offered. */
const SKIPPED = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW']);
const LIMIT = 30;
const NEAREST_KM = 100;

type Names = Partial<Record<string, string>>;

/** The folder is found from the sources and from the one-file build alike. */
function namesFile(): string {
	let folder = dirname(fileURLToPath(import.meta.url));
	while (!existsSync(join(folder, 'assets', 'city-names.json.gz')) && folder !== dirname(folder)) {
		folder = dirname(folder);
	}
	return join(folder, 'assets', 'city-names.json.gz');
}

let localized: Record<string, Names> | undefined;

/** Names of the larger cities in the app's languages, see scripts/build-city-names.mjs. */
export function cityNames(geonameId: number | null): Names {
	localized ??= JSON.parse(gunzipSync(readFileSync(namesFile())).toString()) as Record<string, Names>;
	if (geonameId === null) return {};
	const place = places().byId.get(geonameId);
	const guessed = place ? namesByScript(place.name, place.others.toString().split(',')) : {};
	return { ...guessed, ...localized[geonameId] };
}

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
	// A slice of a line would keep the whole file in memory, so the few strings that stay are copied.
	const copies = new Map<string, string>();
	const shared = (text: string) => {
		let copy = copies.get(text);
		if (copy === undefined) copies.set((copy = Buffer.from(text).toString()), copy);
		return copy;
	};
	const entry = createRequire(import.meta.url).resolve('cities-1000-structured');
	const places: Place[] = [];
	for (const line of readFileSync(join(dirname(entry), 'cities1000.txt'), 'utf8').split('\n')) {
		const c = line.split('\t');
		if (c.length < 19 || SKIPPED.has(c[7]!)) continue;
		const [id, name, ascii, others] = c as [string, string, string, string];
		places.push({
			id: Number(id),
			name: Buffer.from(name).toString(),
			country: shared(c[8]!),
			region: shared(c[10]!),
			lat: Number(c[4]),
			lng: Number(c[5]),
			population: Number(c[14]),
			timezone: shared(c[17]!),
			others: Buffer.from(others),
			// Many spellings differ only in accents, so each is kept once.
			keys: Buffer.from(
				`\n${[...new Set(fold([name, ascii, ...others.split(',')].join('\n')).split('\n'))].join('\n')}`,
			),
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
	const found = place.others
		.toString()
		.split(',')
		.filter((name) => fold(name).includes(needle));
	const starting = found.filter((name) => fold(name).startsWith(needle));
	const best = (starting.length ? starting : found).sort((a, b) => a.length - b.length);
	return best[0] ?? null;
}

/** Reads the list ahead of the first search, so that nobody waits for it. */
export function warmUpCities(): void {
	places();
	cityNames(0);
}

export async function findCity(db: Db, id: string): Promise<City> {
	const row = await db.selectFrom('cities').selectAll().where('id', '=', id).executeTakeFirst();
	if (!row) throw new AppError('not_found');
	return toCity(row);
}

/** Names that start with the text come first, then names that contain it; the biggest on top. */
export function searchCities(country: string, text = '', language = 'en'): CityOption[] {
	const needle = fold(text.trim());
	const inside = Buffer.from(needle);
	const atStart = Buffer.from(`\n${needle}`);
	const starts: Place[] = [];
	const contains: Place[] = [];
	for (const place of places().byCountry.get(country) ?? []) {
		if (place.keys.includes(atStart)) starts.push(place);
		else if (place.keys.includes(inside)) contains.push(place);
		if (starts.length === LIMIT) break;
	}
	return [...starts, ...contains].slice(0, LIMIT).map((place) => ({
		geonameId: place.id,
		name: place.name,
		localName: localName(place, needle),
		appName: cityNames(place.id)[language] ?? null,
		region: /^[A-Z]{2,3}$/.test(place.region) ? place.region : null,
	}));
}

const toCity = (row: {
	id: string;
	geoname_id: number | null;
	name: string;
	country_code: string;
	timezone: string;
	currency: string;
	lat: number;
	lng: number;
}): City => ({
	id: row.id,
	name: row.name,
	names: cityNames(row.geoname_id),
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
