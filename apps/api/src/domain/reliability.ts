import type { Reliability } from '@beauty/contract';

export interface VisitCounts {
  onTime: number;
  late: number;
  noShows: number;
  lateCancels: number;
}

const WEIGHT = { onTime: 5, late: 4, lateCancels: 3, noShows: 1 } as const;

/** Facts only: the average weight of everything that happened. Free cancellations do not count. */
export function reliabilityOf(counts: VisitCounts, warningCount: number): Reliability {
  const keys = Object.keys(WEIGHT) as (keyof typeof WEIGHT)[];
  const total = keys.reduce((sum, k) => sum + counts[k], 0);
  const points = keys.reduce((sum, k) => sum + counts[k] * WEIGHT[k], 0);
  return {
    score: total === 0 ? null : Math.round((points / total) * 10) / 10,
    visits: counts.onTime + counts.late,
    noShows: counts.noShows,
    lateCancels: counts.lateCancels,
    warning: counts.noShows >= warningCount,
  };
}
