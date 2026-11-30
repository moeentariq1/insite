// Filters live in the URL so a filtered list can be bookmarked or shared with yourself.
import type { Distance, Filters, Period, RunType } from '@/core/types';
import { defaultFilters } from '@/core/filters';

export const PERIODS: readonly Period[] = ['4w', '3m', 'year', 'all', 'custom'];
const TYPES: readonly RunType[] = ['all', 'race', 'long'];
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function oneOf<T extends string>(v: string | null, allowed: readonly T[], fallback: T): T {
  return v !== null && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

export function parseFilters(q: URLSearchParams): Filters {
  const d = defaultFilters();
  const month = (v: string | null) => (v && MONTH.test(v) ? v : null);
  return {
    period: oneOf(q.get('period'), PERIODS, d.period),
    from: month(q.get('from')),
    to: month(q.get('to')),
    only: q.get('only') === '1',
    route: q.get('route')?.slice(0, 64) || null,
    hot: q.get('hot') === '1',
    type: oneOf(q.get('type'), TYPES, d.type),
    showHidden: q.get('hidden') === '1',
  };
}

export function filtersToQuery(f: Filters): string {
  const q = new URLSearchParams();
  if (f.period !== 'all') q.set('period', f.period);
  if (f.period === 'custom') {
    if (f.from) q.set('from', f.from);
    if (f.to) q.set('to', f.to);
  }
  if (f.only) q.set('only', '1');
  if (f.route) q.set('route', f.route);
  if (f.hot) q.set('hot', '1');
  if (f.type !== 'all') q.set('type', f.type);
  if (f.showHidden) q.set('hidden', '1');
  const s = q.toString();
  return s ? `?${s}` : '';
}

export const PERIOD_LABELS: Record<Period, string> = {
  '4w': '4 weeks', '3m': '3 months', year: 'This year', all: 'All time', custom: 'Custom',
};

/** A distance page's address, keeping a typed-in distance's metres and the filters. */
export function distanceHref(dist: Distance, f?: Filters): string {
  const q = new URLSearchParams(f ? filtersToQuery(f).slice(1) : '');
  if (dist.key === 'custom') q.set('m', String(dist.m));
  const s = q.toString();
  return `/d/${dist.key}${s ? `?${s}` : ''}`;
}
