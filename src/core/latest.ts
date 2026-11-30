// The latest run, set against the last similar run and the runner's bests.
import type { Dataset, Distance, Run } from './types';
import { DISTANCES } from './distances';
import { defaultFilters } from './filters';
import { bestBefore, ranked } from './rankings';
import { paceOf } from './track';

const SIMILAR_DIST_RATIO = 0.1;
/** Bests inside the latest run are mentioned only when they are in the top 3. */
export const MENTION_TOP_N = 3;

/** Same route first; otherwise the last earlier run within 10% of the distance. */
export function similarTo(ds: Dataset, run: Run): Run | null {
  const earlier = ds.runs.filter(r => r.id !== run.id && r.date < run.date && !ds.hidden.has(r.id));
  const route = ds.routeOf.get(run.id);
  const sameRoute = earlier.filter(r => ds.routeOf.get(r.id) === route);
  const sameLength = earlier.filter(r => Math.abs(r.distM - run.distM) / run.distM <= SIMILAR_DIST_RATIO);
  return sameRoute.at(-1) ?? sameLength.at(-1) ?? null;
}

export interface EffortInside {
  dist: Distance;
  rank: number;
  of: number;
  time: number;
  newBest: boolean;
  /** Seconds faster than the best before this run, when it set a new one. */
  beat: number | null;
}

export interface LatestContext {
  run: Run;
  prev: Run | null;
  /** Seconds faster (positive) than the similar run, at this run's distance and average pace. */
  paceDiff: number | null;
  inside: EffortInside[];
}

export function latestContext(ds: Dataset): LatestContext | null {
  const run = ds.runs.filter(r => !ds.hidden.has(r.id)).at(-1);
  if (!run) return null;
  const prev = similarTo(ds, run);
  const inside = DISTANCES.filter(d => d.m <= run.distM).flatMap(dist => {
    const list = ranked(ds, dist, defaultFilters());
    const row = list.rows.find(x => x.run.id === run.id && !x.near && x.rank !== null);
    if (!row || row.rank === null) return [];
    const before = bestBefore(ds, dist, run.date);
    return [{
      dist, rank: row.rank, of: list.count, time: row.time,
      newBest: before === null || row.time < before,
      beat: before !== null && row.time < before ? before - row.time : null,
    }];
  });
  const paceDiff = prev ? (paceOf(prev) - paceOf(run)) * (run.distM / 1000) : null;
  return { run, prev, paceDiff, inside };
}
