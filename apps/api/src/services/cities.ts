import type { City, CityOption } from '@beauty/contract';
import tzLookup from '@photostructure/tz-lookup';
import cities from 'all-the-cities';
import countryToCurrency from 'country-to-currency';
import type { Db } from '../db';
import { AppError } from '../errors';

/** City data: GeoNames (CC BY 4.0), places with more than 1000 people. */
type Place = (typeof cities)[number];

/** Districts and places that no longer exist are not offered. */
const SKIPPED = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW']);
const LIMIT = 30;
const NEAREST_KM = 100;

const fold = (text: string) =>
	text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').replace(/ł/gi, 'l').toLowerCase();

let index: { byId: Map<number, Place>; byCountry: Map<string, { place: Place; key: string }[]> } | undefined;

/** Built on the first request: the list is large, and tests and tools rarely need it. */
function places() {
	if (index) return index;
	const byId = new Map<number, Place>();
	const byCountry = new Map<string, { place: Place; key: string }[]>();
	for (const place of [...cities].sort((a, b) => b.population - a.population)) {
		if (SKIPPED.has(place.featureCode)) continue;
		byId.set(place.cityId, place);
		const list = byCountry.get(place.country) ?? [];
		list.push({ place, key: fold(place.name) });
		byCountry.set(place.country, list);
	}
	index = { byId, byCountry };
	return index;
}

const toOption = (place: Place): CityOption => ({
	geonameId: place.cityId,
	name: place.name,
	region: /^[A-Z]{2,3}$/.test(place.adminCode) ? place.adminCode : null,
});

/** Names that start with the text come first, then names that contain it; the biggest on top. */
export function searchCities(country: string, text = ''): CityOption[] {
	const needle = fold(text.trim());
	const starts: Place[] = [];
	const contains: Place[] = [];
	for (const { place, key } of places().byCountry.get(country) ?? []) {
		if (key.startsWith(needle)) starts.push(place);
		else if (key.includes(needle)) contains.push(place);
		if (starts.length === LIMIT) break;
	}
	return [...starts, ...contains].slice(0, LIMIT).map(toOption);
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
	const [lng, lat] = place.loc.coordinates;
	const row = await db
		.insertInto('cities')
		.values({
			geoname_id: geonameId,
			name: place.name,
			country_code: place.country,
			timezone: tzLookup(lat, lng),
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
		const [lng, lat] = place.loc.coordinates;
		const dLng = ((((lng - at.lng + 180) % 360) + 360) % 360) - 180;
		const km = Math.hypot(lat - at.lat, dLng * shrink) * 111.2;
		if (km < bestKm) [best, bestKm] = [place, km];
	}
	if (!best) throw new AppError('not_found');
	return chooseCity(db, best.cityId);
}
