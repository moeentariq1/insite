// Ranked lists, progression and best summaries per distance.
import type { Dataset, Distance, Filters, Run } from './types';
import { applyFilters, defaultFilters } from './filters';
import { isNear } from './distances';
import { bestWindow, gpsSuspect } from './track';
import { heatFactor } from './heat';

export interface RankedRow {
  run: Run;
  time: number;
  startM: number;
  /** Near-miss: a run just short of the distance, time estimated from pace. Never ranked. */
  near: boolean;
  suspect: boolean;
  rank: number | null;
  gap: number | null;
}

export interface RankedList {
  rows: RankedRow[];
  best: number | null;
  count: number;
}

export function ranked(ds: Dataset, dist: Distance, f: Filters, { heat = false } = {}): RankedList {
  const rows: RankedRow[] = [];
  for (const run of applyFilters(ds, f, dist)) {
    const w = bestWindow(run, dist.m);
    if (w) {
      const time = heat ? w.time / heatFactor(run.tempC) : w.time;
      rows.push({ run, time, startM: w.startM, near: false, suspect: gpsSuspect(run, ds.confirmed), rank: null, gap: null });
    } else if (isNear(run.distM, dist)) {
      rows.push({ run, time: run.elapsed * (dist.m / run.distM), startM: 0, near: true, suspect: false, rank: null, gap: null });
    }
  }
  const real = rows.filter(x => !x.near && !x.suspect).sort((a, b) => a.time - b.time);
  real.forEach((x, i) => { x.rank = i + 1; });
  const best = real[0]?.time ?? null;
  for (const x of rows) x.gap = best === null ? null : x.time - best;
  return { rows: [...real, ...rows.filter(x => x.near || x.suspect)], best, count: real.length };
}

export interface ProgressionPoint {
  date: Date;
  time: number;
  bestSoFar: number;
  isBest: boolean;
  run: Run;
}

/** Every counted attempt in date order, with the best-so-far line. */
export function progression(ds: Dataset, dist: Distance, f: Filters = defaultFilters()): ProgressionPoint[] {
  const attempts = applyFilters(ds, f, dist)
    .filter(run => !gpsSuspect(run, ds.confirmed))
    .map(run => ({ run, effort: bestWindow(run, dist.m) }))
    .filter((x): x is { run: Run; effort: NonNullable<typeof x.effort> } => x.effort !== null);
  let best = Infinity;
  return attempts.map(({ run, effort }) => {
    const isBest = effort.time < best;
    best = Math.min(best, effort.time);
    return { date: run.date, time: effort.time, bestSoFar: best, isBest, run };
  });
}

export function bestBefore(ds: Dataset, dist: Distance, before: Date): number | null {
  const p = progression(ds, dist).filter(x => x.date < before);
  return p.length ? p[p.length - 1].bestSoFar : null;
}

export interface BestSummary {
  time: number;
  date: Date;
  run: Run;
  /** Seconds against the previous best, negative when faster. Null for the first one. */
  change: number | null;
  points: ProgressionPoint[];
  attempts: number;
}

/** With filters, the best among the runs those filters keep (the Bests page hero); without, all runs. */
export function bestSummary(ds: Dataset, dist: Distance, filters?: Filters): BestSummary | null {
  const points = progression(ds, dist, filters);
  const bests = points.filter(x => x.isBest);
  const cur = bests[bests.length - 1];
  if (!cur) return null;
  const prev = bests[bests.length - 2];
  return { time: cur.time, date: cur.date, run: cur.run, change: prev ? cur.time - prev.time : null, points, attempts: points.length };
}

/** Best in the last 3 months against the best in the 3 months before. */
export function periodCompare(ds: Dataset, dist: Distance): { recent: number | null; before: number | null } {
  const threeAgo = new Date(ds.now); threeAgo.setMonth(threeAgo.getMonth() - 3);
  const sixAgo = new Date(ds.now); sixAgo.setMonth(sixAgo.getMonth() - 6);
  const p = progression(ds, dist);
  const fastest = (xs: ProgressionPoint[]) => (xs.length ? Math.min(...xs.map(x => x.time)) : null);
  return {
    recent: fastest(p.filter(x => x.date >= threeAgo)),
    before: fastest(p.filter(x => x.date >= sixAgo && x.date < threeAgo)),
  };
}
