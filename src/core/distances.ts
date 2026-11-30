import type { Distance, DistanceKey, StandardDistance } from './types';

/**
 * Standard distances. "near" is just short of the distance (listed unranked, never a best);
 * "onlyRange" is a whole run of about this length (the "Only ~5k runs" filter).
 */
export const DISTANCES: readonly StandardDistance[] = [
  { key: '1k', label: '1k', m: 1000, onlyRange: [1000, 1200], near: [950, 999] },
  { key: 'mile', label: 'Mile', m: 1609, onlyRange: [1609, 1800], near: [1580, 1608] },
  { key: '3k', label: '3k', m: 3000, onlyRange: [3000, 3300], near: [2950, 2999] },
  { key: '5k', label: '5k', m: 5000, onlyRange: [5000, 5500], near: [4900, 4999] },
  { key: '10k', label: '10k', m: 10000, onlyRange: [10000, 10800], near: [9900, 9999] },
  { key: '15k', label: '15k', m: 15000, onlyRange: [15000, 16000], near: [14800, 14999] },
  { key: 'half', label: 'Half', m: 21097, onlyRange: [21097, 22000], near: [20900, 21096] },
  { key: 'marathon', label: 'Marathon', m: 42195, onlyRange: [42195, 43500], near: [41800, 42194] },
];

export const DEFAULT_SHOWN_DISTANCES: DistanceKey[] = ['1k', '5k', '10k', 'half'];

/** Typed-in distances: from 200 m to 100 km. */
export const CUSTOM_MIN_M = 200;
export const CUSTOM_MAX_M = 100_000;

export function distanceByKey(key: string): Distance | null {
  return DISTANCES.find(d => d.key === key) ?? null;
}

/** "8k", "12.5k", "800 m": a short label in km, or metres under 1 km. */
function customLabel(m: number): string {
  if (m < 1000) return `${m} m`;
  const km = m / 1000;
  return `${Number.isInteger(km) ? km : Number(km.toFixed(2))}k`;
}

/** A distance the runner typed in. Null when the metres are missing or out of range. */
export function customDistance(m: number): Distance | null {
  if (!Number.isFinite(m)) return null;
  const metres = Math.round(m);
  if (metres < CUSTOM_MIN_M || metres > CUSTOM_MAX_M) return null;
  // The same match as a standard distance, so ranking and compare stay identical.
  const standard = DISTANCES.find(d => d.m === metres);
  if (standard) return standard;
  return {
    key: 'custom',
    label: customLabel(metres),
    m: metres,
    onlyRange: [metres, Math.round(metres * 1.1)],
    near: [Math.round(metres * 0.98), metres - 1],
  };
}

/** Just short of the distance: listed unranked. Anything at or past it is ranked instead. */
export function isNear(distM: number, dist: Distance): boolean {
  return distM >= dist.near[0] && distM < dist.m;
}

export function isWholeRunOf(distM: number, dist: Distance): boolean {
  return distM >= dist.onlyRange[0] && distM <= dist.onlyRange[1];
}

/** A run clearly longer than the distance, so a best at that distance is a stretch inside it. */
export const isInsideLonger = (runM: number, dist: Distance): boolean => runM > dist.m * 1.1;
