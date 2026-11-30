// Track maths: building the distance-sampled track, best efforts, splits, GPS sanity.
import type { Effort, Run, Track } from './types';

/** One track point every 10 m. Small enough for accurate 1k windows, ~1000 numbers per 10k. */
export const TRACK_STEP_M = 10;

/** A 1 km stretch this much faster than the run's own moving pace is probably a GPS jump. */
const GPS_SUSPECT_RATIO = 0.75;

/**
 * Turns Strava's distance and time streams into time-at-every-10-m.
 * Linear interpolation between samples; a pause shows up as a jump in time at one distance.
 */
export function trackFromStreams(distance: readonly number[], time: readonly number[]): Track | null {
  if (distance.length < 2 || distance.length !== time.length) return null;
  const total = distance[distance.length - 1];
  const points = Math.floor(total / TRACK_STEP_M);
  if (points < 1) return null;
  const out: number[] = new Array(points + 1);
  let j = 0;
  for (let k = 0; k <= points; k++) {
    const target = k * TRACK_STEP_M;
    while (j < distance.length - 2 && distance[j + 1] < target) j++;
    const d0 = distance[j], d1 = distance[j + 1];
    const t0 = time[j] - time[0], t1 = time[j + 1] - time[0];
    const frac = d1 > d0 ? Math.min(1, Math.max(0, (target - d0) / (d1 - d0))) : 0;
    out[k] = Math.round((t0 + (t1 - t0) * frac) * 10) / 10;
  }
  return out;
}

/**
 * Moving seconds at every 10 m, totalling Strava's own moving time. Strava's stopped seconds
 * (elapsed minus moving) are taken out of the slowest moments first, so a paused watch (a gap
 * with no distance) goes first, then standing still. Strava's `moving` stream was tried and
 * rejected: it flagged up to 17 minutes as stopped on a run Strava says stopped for 15 seconds.
 */
export function movingTrackFromStreams(distance: readonly number[], time: readonly number[], stoppedS: number): Track | null {
  if (distance.length < 2 || distance.length !== time.length) return null;
  const dt: number[] = [0];
  for (let i = 1; i < time.length; i++) dt.push(Math.max(0, time[i] - time[i - 1]));
  const slowestFirst = dt.map((_, i) => i).slice(1)
    .sort((a, b) => (distance[a] - distance[a - 1]) / (dt[a] || 1) - (distance[b] - distance[b - 1]) / (dt[b] || 1));
  const kept = [...dt];
  let left = Math.max(0, stoppedS);
  for (const i of slowestFirst) {
    if (left <= 0) break;
    const take = Math.min(kept[i], left);
    kept[i] -= take;
    left -= take;
  }
  const cum: number[] = new Array(time.length);
  cum[0] = 0;
  for (let i = 1; i < time.length; i++) cum[i] = cum[i - 1] + kept[i];
  return trackFromStreams(distance, cum);
}

const effortCache = new WeakMap<Run, Map<number, Effort | null>>();

/**
 * Fastest stretch of `m` metres inside the run. Strava's own best effort when it has one for this
 * distance (so the numbers match Strava exactly); otherwise worked out from the track. Null if the run is shorter.
 * Distances that aren't a multiple of the 10 m step (the half is 21,097 m) add the leftover
 * metres at the pace of the next step, or the last step when the window reaches the end.
 */
export function bestWindow(run: Run, m: number): Effort | null {
  let byDist = effortCache.get(run);
  if (!byDist) { byDist = new Map(); effortCache.set(run, byDist); }
  const cached = byDist.get(m);
  if (cached !== undefined) return cached;
  const strava = run.stravaBests?.[m];
  if (strava && run.distM >= m) { byDist.set(m, strava); return strava; }

  const t = run.track;
  const n = Math.floor(m / TRACK_STEP_M);
  const leftover = (m - n * TRACK_STEP_M) / TRACK_STEP_M;
  let best: Effort | null = null;
  if (t && n > 0 && t.length > n && run.distM >= m) {
    for (let i = 0; i + n < t.length; i++) {
      const end = i + n;
      const stepTime = end + 1 < t.length ? t[end + 1] - t[end] : t[end] - t[end - 1];
      const time = t[end] - t[i] + stepTime * leftover;
      if (!best || time < best.time) best = { time, startM: i * TRACK_STEP_M };
    }
  }
  byDist.set(m, best);
  return best;
}

export interface Split {
  km: number;
  time: number;
  lenM: number;
}

export function splits(run: Run): Split[] {
  const t = run.track;
  if (!t) return [];
  const perKm = 1000 / TRACK_STEP_M;
  const out: Split[] = [];
  for (let k = 0; k * perKm < t.length - 1; k++) {
    const a = k * perKm;
    const b = Math.min((k + 1) * perKm, t.length - 1);
    out.push({ km: k + 1, time: t[b] - t[a], lenM: (b - a) * TRACK_STEP_M });
  }
  return out;
}

export function gpsSuspect(run: Run, confirmed: ReadonlySet<string>): boolean {
  if (confirmed.has(run.id) || !run.track) return false;
  const movingPace = run.moving / (run.distM / 1000);
  const fastestKm = bestWindow(run, 1000);
  return fastestKm !== null && fastestKm.time < movingPace * GPS_SUSPECT_RATIO;
}

/** Elapsed seconds per km over the whole run. */
export function paceOf(run: Run): number {
  return run.elapsed / (run.distM / 1000);
}
