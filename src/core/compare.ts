// Side-by-side comparison of two runs, aligned by distance.
import type { Run } from './types';
import { TRACK_STEP_M } from './track';

const POINTS_PER_KM = 1000 / TRACK_STEP_M;

export interface KmRow {
  km: number;
  a: number;
  b: number;
  /** Seconds run A gained on B in this km (positive = A faster). */
  diff: number;
  /** Length in metres when the last km is partial, else null. */
  partial: number | null;
}

export interface Comparison {
  lenM: number;
  /** Seconds A is ahead of B at every 10 m (positive = A ahead). */
  gap: number[];
  kmRows: KmRow[];
  total: number;
}

export interface CompareOptions {
  /** Compare only this many metres, starting at each run's own offset. Defaults to the shorter run. */
  m?: number | null;
  aStartM?: number;
  bStartM?: number;
}

export function compareRuns(a: Run, b: Run, { m = null, aStartM = 0, bStartM = 0 }: CompareOptions = {}): Comparison | null {
  const ta = a.track, tb = b.track;
  if (!ta || !tb) return null;
  const ia = Math.round(aStartM / TRACK_STEP_M), ib = Math.round(bStartM / TRACK_STEP_M);
  const available = Math.min(ta.length - 1 - ia, tb.length - 1 - ib);
  const n = Math.min(available, Math.floor((m ?? Math.min(a.distM, b.distM)) / TRACK_STEP_M));
  if (n < 1) return null;

  const gap: number[] = [];
  for (let i = 0; i <= n; i++) gap.push((tb[ib + i] - tb[ib]) - (ta[ia + i] - ta[ia]));

  const kmRows: KmRow[] = [];
  for (let k = 0; k * POINTS_PER_KM < n; k++) {
    const s = k * POINTS_PER_KM, e = Math.min(n, (k + 1) * POINTS_PER_KM);
    const timeA = ta[ia + e] - ta[ia + s], timeB = tb[ib + e] - tb[ib + s];
    kmRows.push({ km: k + 1, a: timeA, b: timeB, diff: timeB - timeA, partial: e - s < POINTS_PER_KM ? (e - s) * TRACK_STEP_M : null });
  }
  return { lenM: n * TRACK_STEP_M, gap, kmRows, total: gap[gap.length - 1] };
}

/** The km where the difference was biggest either way. */
export function biggestKm(c: Comparison): KmRow {
  return c.kmRows.reduce((x, y) => (Math.abs(y.diff) > Math.abs(x.diff) ? y : x));
}
