export interface CityMap {
	width: number;
	height: number;
	west: number;
	east: number;
	north: number;
	south: number;
	places: { name: string; x: number; y: number }[];
	land: { green: string; sand: string; sea: string };
	roads: { path: string; street: string; road: string; main: string };
}
