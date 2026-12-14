// Whole kilometres of each run laid out as two columns, and a bracket that picks a stretch of them.
// The bracket always covers whole km and the same number of km on both runs.
import type { Track } from './types';
import { TRACK_STEP_M } from './track';

const KM_M = 1000;
const STEPS_PER_KM = KM_M / TRACK_STEP_M;

export interface KmCell {
  /** Metres from the start of the run to the start of this km. */
  startM: number;
  time: number;
}

export interface KmColumn {
  cells: KmCell[];
  /** Whole km before the origin: cells[lead] starts at the origin. */
  lead: number;
  /** What is left after the last whole km, or null when the run ends on one. */
  tail: { lenM: number; time: number } | null;
}

export interface Columns {
  a: KmColumn;
  b: KmColumn;
}

/** First bracketed km of each run (an index into its cells) and how many km the bracket covers. */
export interface Bracket {
  a: number;
  b: number;
  len: number;
}

export type Side = 'a' | 'b';
/** The part of a bracket being dragged: the whole thing, or one end. */
export type Grip = 'body' | 'start' | 'end';

export interface StretchPair {
  a: KmCell;
  b: KmCell;
  /** Seconds A gained on B in this pair (positive = A faster). */
  diff: number;
}

export interface Stretch {
  timeA: number;
  timeB: number;
  /** Seconds A gained on B over the bracket (positive = A faster). */
  diff: number;
  pairs: StretchPair[];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const otherSide = (side: Side): Side => (side === 'a' ? 'b' : 'a');

/**
 * The run cut into whole km, lined up so that one km starts exactly at `originM`
 * (the start of a best stretch inside a longer run). With no origin, km 1 starts at the start.
 */
export function kmColumn(track: Track, originM = 0): KmColumn {
  const last = track.length - 1;
  const originStep = clamp(Math.round(originM / TRACK_STEP_M), 0, Math.max(0, last));
  const lead = Math.floor(originStep / STEPS_PER_KM);
  const cells: KmCell[] = [];
  let s = originStep - lead * STEPS_PER_KM;
  for (; s + STEPS_PER_KM <= last; s += STEPS_PER_KM) {
    cells.push({ startM: s * TRACK_STEP_M, time: track[s + STEPS_PER_KM] - track[s] });
  }
  const tail = last > s ? { lenM: (last - s) * TRACK_STEP_M, time: track[last] - track[s] } : null;
  return { cells, lead, tail };
}

/** Empty rows above each column so both origins sit on the same row. */
export function rowPads(cols: Columns): Record<Side, number> {
  const top = Math.max(cols.a.lead, cols.b.lead);
  return { a: top - cols.a.lead, b: top - cols.b.lead };
}

/**
 * The bracket to start with: from each origin, over `lenKm` km or as far as both runs go.
 * Null when there is no whole km to bracket (a run or a compared distance under 1 km).
 */
export function defaultBracket(cols: Columns, lenKm: number | null): Bracket | null {
  const room = Math.min(cols.a.cells.length - cols.a.lead, cols.b.cells.length - cols.b.lead);
  const len = Math.min(room, lenKm === null ? room : Math.floor(lenKm));
  return len < 1 ? null : { a: cols.a.lead, b: cols.b.lead, len };
}

/**
 * Where the bracket ends up after dragging one grip by `rows` km from `from`.
 * Linked: both sides move and resize together. Unlinked: each side slides on its own,
 * and a resize keeps the other side inside its run by sliding it back if it has to.
 */
export function dragBracket(cols: Columns, from: Bracket, side: Side, grip: Grip, rows: number, linked: boolean): Bracket {
  const n: Record<Side, number> = { a: cols.a.cells.length, b: cols.b.cells.length };
  const other = otherSide(side);
  const next: Bracket = { ...from };

  if (grip === 'body') {
    if (linked) {
      const d = clamp(rows, -Math.min(from.a, from.b), Math.min(n.a - from.len - from.a, n.b - from.len - from.b));
      next.a += d;
      next.b += d;
    } else {
      next[side] = clamp(from[side] + rows, 0, n[side] - from.len);
    }
    return next;
  }

  if (grip === 'end') {
    const max = linked ? Math.min(n.a - from.a, n.b - from.b) : Math.min(n[side] - from[side], n[other]);
    next.len = clamp(from.len + rows, 1, max);
  } else {
    const lowest = linked ? -Math.min(from.a, from.b) : Math.max(-from[side], from.len - n[other]);
    const d = clamp(rows, lowest, from.len - 1);
    next.len = from.len - d;
    next[side] = from[side] + d;
    if (linked) next[other] = from[other] + d;
  }
  if (!linked) next[other] = Math.min(from[other], n[other] - next.len);
  return next;
}

/** Brings both sides onto the same rows, staying as close to side A as both runs allow. */
export function linkBracket(cols: Columns, from: Bracket): Bracket {
  const pad = rowPads(cols);
  const firstRow = Math.max(pad.a, pad.b);
  const endRow = Math.min(pad.a + cols.a.cells.length, pad.b + cols.b.cells.length);
  const len = clamp(from.len, 1, Math.max(1, endRow - firstRow));
  const row = clamp(from.a + pad.a, firstRow, Math.max(firstRow, endRow - len));
  return { a: row - pad.a, b: row - pad.b, len };
}

export function isLinked(cols: Columns, br: Bracket): boolean {
  const pad = rowPads(cols);
  return br.a + pad.a === br.b + pad.b;
}

/** Times over the bracket, and each bracketed km of A against the km of B in the same place. */
export function stretchOf(cols: Columns, br: Bracket): Stretch {
  const pairs: StretchPair[] = [];
  let timeA = 0, timeB = 0;
  for (let i = 0; i < br.len; i++) {
    const a = cols.a.cells[br.a + i], b = cols.b.cells[br.b + i];
    if (!a || !b) break;
    timeA += a.time;
    timeB += b.time;
    pairs.push({ a, b, diff: b.time - a.time });
  }
  return { timeA, timeB, diff: timeB - timeA, pairs };
}

/** A best stretch that starts within this of the run's start reads as starting at the start. */
const START_EDGE_M = 100;

/** True when the column's km start on whole km of the run (near enough), so they can be called km 1, km 2. */
function onWholeKm(col: KmColumn): boolean {
  return (col.cells[0]?.startM ?? 0) < START_EDGE_M;
}

/** A point along the run in km to one decimal, rounded down so consecutive km always read exactly 1 apart. */
function kmMark(m: number): number {
  return Math.floor(m / 100) / 10;
}

/** A km's name in its column: "3", or where it starts ("2.1") when the column is offset to a best stretch. */
export function cellLabel(col: KmColumn, index: number): string {
  return onWholeKm(col) ? String(index + 1) : kmMark(col.cells[index].startM).toFixed(1);
}

/** "km 2", "km 2 to 4", or "2.1 to 4.1 km" when the column is offset. */
export function rangeLabel(col: KmColumn, start: number, len: number): string {
  if (onWholeKm(col)) return len === 1 ? `km ${start + 1}` : `km ${start + 1} to ${start + len}`;
  const from = kmMark(col.cells[start].startM);
  return `${from.toFixed(1)} to ${(from + len).toFixed(1)} km`;
}
