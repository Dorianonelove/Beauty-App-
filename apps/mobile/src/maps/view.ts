import type { CityMap } from './types';

export interface MapPoint {
  x: number;
  y: number;
}
/** What part of the drawing is on the screen: its centre and its width in the drawing's units. */
export interface MapView extends MapPoint {
  w: number;
}
export interface Size {
  width: number;
  height: number;
}

const CLOSEST = 240;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));

/** The widest view that still has no empty space around the drawing. */
const widest = (map: CityMap, box: Size) => Math.min(map.width, (map.height * box.width) / box.height);

export function clampView(view: MapView, map: CityMap, box: Size): MapView {
  const w = clamp(view.w, Math.min(CLOSEST, widest(map, box)), widest(map, box));
  const h = (w * box.height) / box.width;
  return { w, x: clamp(view.x, w / 2, map.width - w / 2), y: clamp(view.y, h / 2, map.height - h / 2) };
}

/** A view with as many of the points as fit, taking them in the given order. */
export function fitView(points: MapPoint[], map: CityMap, box: Size, narrowest: number): MapView {
  const first = points[0] ?? { x: map.width / 2, y: map.height / 2 };
  const maxW = widest(map, box) * 0.86;
  const maxH = map.height * 0.8;
  let area = { left: first.x, right: first.x, top: first.y, bottom: first.y };
  for (const { x, y } of points) {
    const next = {
      left: Math.min(area.left, x),
      right: Math.max(area.right, x),
      top: Math.min(area.top, y),
      bottom: Math.max(area.bottom, y),
    };
    if (next.right - next.left <= maxW && next.bottom - next.top <= maxH) area = next;
  }
  // The margins leave room for the pins themselves and for the buttons at the edges.
  const w = Math.max(
    narrowest,
    (area.right - area.left) / 0.78,
    ((area.bottom - area.top) / 0.72) * (box.width / box.height),
  );
  return clampView({ x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2, w }, map, box);
}

/** Pins that would cover each other become one with a number. */
export function groupPins<T extends { at: MapPoint }>(pins: T[], scale: number, distance = 42): T[][] {
  const groups: T[][] = [];
  for (const pin of pins) {
    const near = groups.find(
      ([first]) => Math.hypot(first!.at.x - pin.at.x, first!.at.y - pin.at.y) * scale < distance,
    );
    if (near) near.push(pin);
    else groups.push([pin]);
  }
  return groups;
}

export const middle = (points: MapPoint[]): MapPoint => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});
