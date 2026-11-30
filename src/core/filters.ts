// Run filters shared by every list. The URL holds the state; see lib/filters-url.ts.
import type { Dataset, Distance, Filters, Run } from './types';
import { isNear, isWholeRunOf } from './distances';

/** Apparent temperature at or above which a run counts as hot. */
export const HOT_RUN_C = 28;

export function defaultFilters(): Filters {
  return { period: 'all', from: null, to: null, only: false, route: null, hot: false, type: 'all', showHidden: false };
}

function monthStart(ym: string): Date {
  return new Date(`${ym}-01T00:00:00`);
}

export function periodRange(f: Filters, now: Date): { start: Date; end: Date } {
  const end = new Date(now.getTime() + 1);
  const start = new Date(now);
  switch (f.period) {
    case '4w': start.setDate(start.getDate() - 28); return { start, end };
    case '3m': start.setMonth(start.getMonth() - 3); return { start, end };
    case 'year': return { start: new Date(now.getFullYear(), 0, 1), end };
    case 'custom': {
      const customEnd = f.to ? monthStart(f.to) : null;
      customEnd?.setMonth(customEnd.getMonth() + 1);
      return { start: f.from ? monthStart(f.from) : new Date(0), end: customEnd ?? end };
    }
    case 'all': return { start: new Date(0), end };
  }
}

export function applyFilters(ds: Dataset, f: Filters, dist: Distance | null = null): Run[] {
  const { start, end } = periodRange(f, ds.now);
  return ds.runs.filter(r => {
    if (r.date < start || r.date >= end) return false;
    if (!f.showHidden && ds.hidden.has(r.id)) return false;
    if (f.hot && r.tempC !== null && r.tempC >= HOT_RUN_C) return false;
    if (f.route && ds.routeOf.get(r.id) !== f.route) return false;
    if (f.type === 'race' && !ds.races.has(r.id)) return false;
    if (f.type === 'long' && r.distM < ds.longThresholdM) return false;
    if (f.only && dist && !isWholeRunOf(r.distM, dist) && !isNear(r.distM, dist)) return false;
    return true;
  });
}

export function activeFilterCount(f: Filters): number {
  const d = defaultFilters();
  // from/to only matter with a custom period, which `period` already counts.
  const keys: readonly (keyof Filters)[] = ['period', 'only', 'route', 'hot', 'type', 'showHidden'];
  return keys.filter(k => f[k] !== d[k]).length;
}
