// Weekly volume. Weeks start on Monday in the device time zone.
import type { Dataset } from './types';

const USUAL_WEEKS = 4;

export function weekStart(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

function kmBetween(ds: Dataset, start: Date, end: Date): number {
  let m = 0;
  for (const r of ds.runs) if (r.date >= start && r.date < end && !ds.hidden.has(r.id)) m += r.distM;
  return m / 1000;
}

export interface WeekTotal {
  start: Date;
  km: number;
  current: boolean;
}

export function weeks(ds: Dataset, n = 12): WeekTotal[] {
  const cur = weekStart(ds.now);
  return Array.from({ length: n }, (_, i) => {
    const start = new Date(cur); start.setDate(cur.getDate() - (n - 1 - i) * 7);
    const end = new Date(start); end.setDate(start.getDate() + 7);
    return { start, km: kmBetween(ds, start, end), current: i === n - 1 };
  });
}

export interface ThisWeek {
  km: number;
  /** Average km over the same days of the previous 4 weeks. */
  usualKm: number;
  /** Monday is 0. */
  dayIdx: number;
  /** Average of the previous 4 full weeks. */
  avgFullKm: number;
}

export function thisWeek(ds: Dataset): ThisWeek {
  const start = weekStart(ds.now);
  const dayIdx = (ds.now.getDay() + 6) % 7;
  const km = kmBetween(ds, start, new Date(ds.now.getTime() + 1));
  let usual = 0;
  for (let k = 1; k <= USUAL_WEEKS; k++) {
    const s = new Date(start); s.setDate(start.getDate() - 7 * k);
    const e = new Date(s); e.setDate(s.getDate() + dayIdx + 1);
    usual += kmBetween(ds, s, e);
  }
  const full = weeks(ds, USUAL_WEEKS + 1).slice(0, USUAL_WEEKS);
  return { km, usualKm: usual / USUAL_WEEKS, dayIdx, avgFullKm: full.reduce((a, w) => a + w.km, 0) / USUAL_WEEKS };
}
