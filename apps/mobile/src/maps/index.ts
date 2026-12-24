import type { CityMap } from './types';

export type { CityMap } from './types';

/** Map units are pixels of the whole world at this zoom level of the usual web tiles. */
const BASE_ZOOM = 15;
const TILE = 256;
const WORLD = TILE * 2 ** BASE_ZOOM;
/** How far the map reaches from the city centre in each direction, about 20 km in Europe. */
const REACH = 6000;

const TILE_URL = process.env.EXPO_PUBLIC_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/** The web map's projection ends here: towards the poles it runs off to infinity. */
const MAX_LAT = 85;

const world = (at: { lat: number; lng: number }) => ({
	x: ((at.lng + 180) / 360) * WORLD,
	y:
		((1 -
			Math.asinh(Math.tan((Math.max(-MAX_LAT, Math.min(MAX_LAT, at.lat)) * Math.PI) / 180)) / Math.PI) /
			2) *
		WORLD,
});

export function cityMap(centre: { lat: number; lng: number }): CityMap {
	const { x, y } = world(centre);
	return { left: x - REACH, top: y - REACH, width: REACH * 2, height: REACH * 2 };
}

export function toMapPoint(map: CityMap, at: { lat: number; lng: number }) {
	const { x, y } = world(at);
	return { x: x - map.left, y: y - map.top };
}

/** The tiles that cover an area of the map, at the sharpness that fits the screen. */
export function tilesIn(map: CityMap, area: { x: number; y: number; w: number; h: number }, scale: number) {
	const zoom = Math.max(8, Math.min(19, Math.round(BASE_ZOOM + Math.log2(scale))));
	const size = TILE * 2 ** (BASE_ZOOM - zoom);
	const tiles: { key: string; url: string; x: number; y: number; size: number }[] = [];
	const count = 2 ** zoom;
	for (
		let column = Math.floor((map.left + area.x) / size);
		column * size < map.left + area.x + area.w;
		column++
	) {
		for (let row = Math.floor((map.top + area.y) / size); row * size < map.top + area.y + area.h; row++) {
			if (row < 0 || row >= count) continue;
			const wrapped = ((column % count) + count) % count;
			tiles.push({
				key: `${zoom}/${column}/${row}`,
				url: TILE_URL.replace('{z}', String(zoom))
					.replace('{x}', String(wrapped))
					.replace('{y}', String(row)),
				x: column * size - map.left,
				y: row * size - map.top,
				size,
			});
		}
	}
	return tiles;
}
