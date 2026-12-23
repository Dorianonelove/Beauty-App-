import { budva } from './budva';
import type { CityMap } from './types';

export type { CityMap } from './types';

/** By the city's name in the API. A city without a drawing simply has no map button. */
const MAPS: Record<string, CityMap> = { Budva: budva };
export const cityMap = (city: string | undefined): CityMap | undefined => (city ? MAPS[city] : undefined);

export const toMapPoint = (map: CityMap, at: { lat: number; lng: number }) => ({
  x: ((at.lng - map.west) / (map.east - map.west)) * map.width,
  y: ((map.north - at.lat) / (map.north - map.south)) * map.height,
});
