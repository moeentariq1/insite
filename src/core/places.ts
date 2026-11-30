// Where runs happen: each run's start point is matched to the nearest town in a town list
// served with the app, then runs are counted per town. Runs on a device, nothing leaves it.
import type { Run } from './types';
import { haversineM, type LatLng } from './geo';

/** [latitude x 100, longitude x 100, name, ISO country code], as in public/places/t/*.json. */
export type TownRow = readonly [number, number, string, string];

export interface Town {
  key: string;
  name: string;
  country: string;
}

export interface Place {
  key: string;
  /** Null for runs with no start point, or far from any town. */
  town: Town | null;
  kind: 'town' | 'away' | 'no-gps';
  runs: number;
  /** Share of all runs counted, 0..1. */
  share: number;
  distM: number;
  /** Seconds, following the Time setting (elapsed or moving). */
  time: number;
}

/** Town tiles are this many degrees square. Must match the build script for public/places/t. */
export const TILE_DEG = 10;
/** Towns are looked for within this many degrees of a start (about 55 km). */
const SEARCH_DEG = 0.5;
/** A start further than this from every town counts as away from towns. */
const MAX_TOWN_M = 40_000;

export const AWAY_KEY = 'away';
export const NO_GPS_KEY = 'no-gps';

const tileOf = (lat: number, lng: number) => `${Math.floor(lat / TILE_DEG)}_${Math.floor(lng / TILE_DEG)}`;

/** Every tile a run could find its nearest town in, so a start near a tile edge still sees both sides. */
export function tilesFor(runs: readonly Run[]): string[] {
  const keys = new Set<string>();
  for (const r of runs) {
    if (!r.start) continue;
    const [lat, lng] = r.start;
    for (const dLat of [-SEARCH_DEG, SEARCH_DEG]) for (const dLng of [-SEARCH_DEG, SEARCH_DEG]) keys.add(tileOf(lat + dLat, lng + dLng));
  }
  return [...keys].sort();
}

export function nearestTown(start: LatLng, rows: readonly TownRow[]): Town | null {
  let best: TownRow | null = null, bestM = Infinity;
  for (const row of rows) {
    const lat = row[0] / 100, lng = row[1] / 100;
    if (Math.abs(lat - start[0]) > SEARCH_DEG || Math.abs(lng - start[1]) > SEARCH_DEG) continue;
    const m = haversineM(start, [lat, lng]);
    if (m < bestM) { bestM = m; best = row; }
  }
  if (!best || bestM > MAX_TOWN_M) return null;
  return { key: `${best[3]}:${best[2]}:${best[0]}:${best[1]}`, name: best[2], country: best[3] };
}

const KIND_ORDER: Record<Place['kind'], number> = { town: 0, away: 1, 'no-gps': 2 };

/** Runs counted per place: towns with the most runs first, then runs away from towns, then runs with no GPS. */
export function summarisePlaces(runs: readonly Run[], rows: readonly TownRow[]): Place[] {
  const byKey = new Map<string, Place>();
  for (const run of runs) {
    const town = run.start ? nearestTown(run.start, rows) : null;
    const kind: Place['kind'] = town ? 'town' : run.start ? 'away' : 'no-gps';
    const key = town?.key ?? (kind === 'away' ? AWAY_KEY : NO_GPS_KEY);
    const place = byKey.get(key) ?? { key, town, kind, runs: 0, share: 0, distM: 0, time: 0 };
    place.runs += 1;
    place.distM += run.distM;
    place.time += run.elapsed; // in a moving-time dataset, elapsed already holds the moving time
    byKey.set(key, place);
  }
  const total = runs.length;
  return [...byKey.values()]
    .map(p => ({ ...p, share: total ? p.runs / total : 0 }))
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || b.runs - a.runs || b.distM - a.distM);
}
