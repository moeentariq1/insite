// Builds the read model every screen works from: runs plus the runner's edits.
import type { Dataset, Edits, Route, Run } from './types';
import { DEFAULT_SHOWN_DISTANCES } from './distances';
import { haversineM } from './geo';

const SAME_ROUTE_START_M = 150;
const SAME_ROUTE_DIST_RATIO = 0.05;
const LONG_RUN_WINDOW_DAYS = 56;
const LONG_RUN_MIN_RUNS = 8;
const LONG_RUN_FACTOR = 1.5;
const DAY_MS = 86_400_000;

export const EMPTY_EDITS: Edits = {
  hidden: [],
  raceMarks: {},
  confirmed: [],
  shownDistances: DEFAULT_SHOWN_DISTANCES,
  units: 'km',
  placeNames: {},
  timing: 'elapsed',
};

/**
 * Moving time is applied here, once: each run's clock becomes its moving clock, so every
 * screen and calculation downstream follows without knowing about the setting. Strava's own
 * best efforts are elapsed time, so they are left out in moving mode.
 */
function onMovingClock(run: Run): Run {
  return { ...run, elapsed: run.moving, track: run.movingTrack ?? run.track, stravaBests: null };
}

export function createDataset(runs: readonly Run[], edits: Edits, now: Date): Dataset {
  const timed = edits.timing === 'moving' ? runs.map(onMovingClock) : runs;
  const sorted = [...timed].sort((a, b) => a.date.getTime() - b.date.getTime());
  const hidden = new Set(edits.hidden);
  const races = new Set(sorted.filter(r => edits.raceMarks[r.id] ?? r.markedRace).map(r => r.id));
  const { routeOf, routes } = groupRoutes(sorted);
  return {
    runs: sorted,
    now,
    hidden,
    races,
    confirmed: new Set(edits.confirmed),
    routeOf,
    routes,
    longThresholdM: longThreshold(sorted, now),
    timing: edits.timing,
  };
}

export function visibleRuns(ds: Dataset): Run[] {
  return ds.runs.filter(r => !ds.hidden.has(r.id));
}

function longThreshold(runs: readonly Run[], now: Date): number {
  const from = now.getTime() - LONG_RUN_WINDOW_DAYS * DAY_MS;
  const recent = runs.filter(r => r.date.getTime() >= from).map(r => r.distM).sort((a, b) => a - b);
  if (recent.length < LONG_RUN_MIN_RUNS) return Infinity;
  return recent[Math.floor(recent.length / 2)] * LONG_RUN_FACTOR;
}

/** Same route = start within 150 m and distance within 5%. Sample runs carry a route name instead. */
function groupRoutes(runs: readonly Run[]): { routeOf: Map<string, string>; routes: Route[] } {
  const routeOf = new Map<string, string>();
  const reps: { key: string; run: Run; count: number; name: string }[] = [];
  for (const run of runs) {
    const match = reps.find(rep => sameRoute(rep.run, run));
    if (match) { match.count++; routeOf.set(run.id, match.key); continue; }
    const key = run.routeName ?? `route-${reps.length + 1}`;
    const name = run.routeName ?? `${(run.distM / 1000).toFixed(1)} km route`;
    reps.push({ key, run, count: 1, name });
    routeOf.set(run.id, key);
  }
  const routes = reps.filter(r => r.count >= 2).map(r => ({ key: r.key, name: r.name, runCount: r.count }));
  return { routeOf, routes };
}

function sameRoute(a: Run, b: Run): boolean {
  if (a.routeName || b.routeName) return a.routeName === b.routeName;
  if (!a.start || !b.start) return false;
  if (Math.abs(a.distM - b.distM) / a.distM > SAME_ROUTE_DIST_RATIO) return false;
  return haversineM(a.start, b.start) <= SAME_ROUTE_START_M;
}
