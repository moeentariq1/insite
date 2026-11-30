'use client';
import type { Dataset, Distance, Filters, Units } from '@/core/types';
import { activeFilterCount, defaultFilters } from '@/core/filters';
import { fmtDist } from '@/core/format';

/** Says which filter emptied the list, or how far the longest run got. */
export function DistanceEmpty({ ds, dist, filters, units, onClear }: { ds: Dataset; dist: Distance; filters: Filters; units: Units; onClear(f: Filters): void }) {
  const filtered = activeFilterCount(filters) > 0;
  const longest = ds.runs.reduce((m, r) => Math.max(m, r.distM), 0);
  const reason = filters.route ? `None of your runs on that route covered ${dist.label}.`
    : filters.type === 'race' ? `No ${dist.label} race marked yet. Open a run and mark it as a race.`
    : filters.period !== 'all' ? 'Nothing in this period. Try a longer one.'
    : `Your longest run so far is ${fmtDist(longest, units)}.`;
  return (
    <div className="panel empty">
      <h2>No {dist.label} times {filtered ? 'match' : 'yet'}</h2>
      <p>{reason}</p>
      {filtered && <button type="button" className="btn" onClick={() => onClear(defaultFilters())}>Clear filters</button>}
    </div>
  );
}
