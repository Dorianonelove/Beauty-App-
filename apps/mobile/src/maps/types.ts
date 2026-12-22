/** A picture of the city drawn in advance: it needs no map service, key or connection. */
export interface CityMap {
  /** Size of the drawing in its own units. */
  width: number;
  height: number;
  /** Edges in degrees. Over a few kilometres the drawing is linear in both directions. */
  west: number;
  east: number;
  north: number;
  south: number;
  places: { name: string; x: number; y: number }[];
  land: { green: string; sand: string; sea: string };
  roads: { path: string; street: string; road: string; main: string };
}
