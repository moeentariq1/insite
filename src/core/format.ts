// Display formatting. UK formats throughout.
import type { Units } from './types';

export const KM_PER_MI = 1.609344;
const DAY_MS = 86_400_000;

export function fmtTime(s: number | null): string {
  if (s === null || !Number.isFinite(s)) return '-';
  if (s < 0) return `-${fmtTime(-s)}`;
  const total = Math.round(s);
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), sec = total % 60;
  const ss = String(sec).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** A time difference without a sign: "32s" under a minute, "5:32" from a minute up. */
export function fmtSecs(s: number): string {
  const n = Math.round(Math.abs(s));
  return n < 60 ? `${n}s` : fmtTime(n);
}

/** A total of time spent: "45 min", "12 h 05 min". */
export function fmtHours(s: number): string {
  const totalMin = Math.round(Math.max(0, s) / 60);
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}

/** "+22s", "-1:05", "level". */
export function fmtGap(s: number | null): string {
  if (s === null || !Number.isFinite(s)) return '';
  const rounded = Math.round(s);
  if (rounded === 0) return 'level';
  const abs = Math.abs(rounded);
  return (rounded > 0 ? '+' : '-') + (abs >= 60 ? fmtTime(abs) : `${abs}s`);
}

/** A point along a run in the chosen units: "2.5 km", "1.6 mi". */
export function fmtAt(m: number, units: Units): string {
  return fmtDist(m, units, 1);
}

/** Within this of the start or finish, a stretch reads as "first" or "last" rather than a position. */
const STRETCH_EDGE_M = 50;

/** Where a best stretch sits in a longer run: "First 5k of a 7.0 km run", "5k from 2.1 km of a 10.3 km run". */
export function fmtStretch(label: string, distM: number, runM: number, startM: number, units: Units): string {
  const run = `a ${fmtDist(runM, units)} run`;
  if (startM < STRETCH_EDGE_M) return `First ${label} of ${run}`;
  if (runM - (startM + distM) < STRETCH_EDGE_M) return `Last ${label} of ${run}`;
  return `${label} from ${fmtAt(startM, units)} of ${run}`;
}

export function fmtDist(m: number, units: Units, dp = 1): string {
  return units === 'mi' ? `${(m / 1000 / KM_PER_MI).toFixed(dp)} mi` : `${(m / 1000).toFixed(dp)} km`;
}

export function fmtPace(secPerKm: number, units: Units): string {
  const v = units === 'mi' ? secPerKm * KM_PER_MI : secPerKm;
  return `${fmtTime(v)}/${units}`;
}

export function fmtDate(d: Date, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  // en-GB writes September as "Sept"; every other month is three letters.
  return d.toLocaleDateString('en-GB', opts).replace(/\bSept\b/, 'Sep');
}

/** "Thu 3 Dec" */
export function fmtDay(d: Date): string {
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\bSept\b/, 'Sep');
}

export function fmtClock(d: Date): string {
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** Calendar days, so a run at 23:00 is "yesterday" by the next morning. */
export function ago(d: Date, now: Date): string {
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(d)) / DAY_MS);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  return `${Math.round(days / 30)} months ago`;
}

export function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return n + (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
}

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
