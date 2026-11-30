'use client';
// Filters on the page itself: every change applies at once and the list, chart and count update.
import { useMemo } from 'react';
import type { Dataset, Distance, Filters, Period, RunType, Timing } from '@/core/types';
import { defaultFilters, HOT_RUN_C } from '@/core/filters';
import { fmtDate } from '@/core/format';
import { PERIOD_LABELS, PERIODS } from '@/lib/filters-url';
import { Segmented, Switch } from '@/components/ui/Controls';
import { Listbox } from '@/components/ui/Listbox';
import { TIMING_HINT, TimingControl } from '@/components/ui/TimingControl';

interface Props {
  id: string;
  /** Phones show the panel only when opened; wide screens always show it (CSS). */
  open: boolean;
  ds: Dataset;
  dist: Distance;
  filters: Filters;
  onChange(f: Filters): void;
  timing: Timing;
  onTiming(t: Timing): void;
}

const ANY_ROUTE = '__any';

function monthOptions(ds: Dataset) {
  const first = ds.runs[0]?.date ?? ds.now;
  const out: { value: string; label: string }[] = [];
  for (let d = new Date(first.getFullYear(), first.getMonth(), 1); d <= ds.now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    out.push({ value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: fmtDate(d, { month: 'long', year: 'numeric' }) });
  }
  return out;
}

const isDefault = (f: Filters) => JSON.stringify(f) === JSON.stringify(defaultFilters());

export function FilterPanel({ id, open, ds, dist, filters, onChange, timing, onTiming }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const months = useMemo(() => monthOptions(ds), [ds]);
  const hasWeather = ds.runs.some(r => r.tempC !== null);
  // Only routes long enough to hold this distance (or come just short of it) are offered.
  const longEnough = useMemo(() => new Set(ds.runs.filter(r => r.distM >= dist.near[0]).map(r => ds.routeOf.get(r.id))), [ds, dist]);
  const routeOptions = [{ value: ANY_ROUTE, label: 'Any route' }, ...ds.routes.filter(r => longEnough.has(r.key)).map(r => ({ value: r.key, label: r.name, hint: `${r.runCount} runs` }))];

  return (
    <section id={id} className="panel filter-panel" data-open={open || undefined} aria-label="Filters">
      <div className="field filter-period">
        <span className="field-label">Period</span>
        <Segmented<Period>
          label="Period" value={filters.period}
          options={PERIODS.map(p => [p, PERIOD_LABELS[p]] as const)}
          onChange={period => set(period === 'custom'
            ? { period, from: filters.from ?? months[0]?.value ?? null, to: filters.to ?? months.at(-1)?.value ?? null }
            : { period })}
        />
        {filters.period === 'custom' && months.length > 0 && (
          <div className="custom-range">
            <Listbox label="From" options={months} value={filters.from ?? months[0].value} onChange={from => set({ from })} />
            <Listbox label="To" options={months} value={filters.to ?? months[months.length - 1].value} onChange={to => set({ to })} />
          </div>
        )}
        <p className="field-hint">Only runs from this stretch of time count, for the list, the chart and the best.</p>
      </div>
      <div className="field">
        <span className="field-label">Time</span>
        <TimingControl value={timing} onChange={onTiming} />
        <p className="field-hint">{TIMING_HINT} Also in Settings.</p>
      </div>
      <div className="field">
        <span className="field-label">Type</span>
        <Segmented<RunType> label="Type" value={filters.type} options={[['all', 'All'], ['race', 'Races'], ['long', 'Long runs']]} onChange={type => set({ type })} />
        <p className="field-hint">Races: runs marked as a race on Strava or on a run&apos;s page here. Long runs: at least one and a half times your usual run over the last 8 weeks.</p>
      </div>
      {routeOptions.length > 1 && (
        <div className="field">
          <Listbox label="Same route" options={routeOptions} value={filters.route ?? ANY_ROUTE} onChange={v => set({ route: v === ANY_ROUTE ? null : v })} />
          <p className="field-hint">Only runs on one route, so the hills and turns match. Runs that start within 150 m of each other and are within 5% of the same length count as one route.</p>
        </div>
      )}
      <div className="field">
        <Switch title={`Only ~${dist.label} runs`} hint={`Whole runs of about ${dist.label}, not a ${dist.label} inside a longer run`} checked={filters.only} onChange={only => set({ only })} />
      </div>
      {hasWeather && (
        <div className="field">
          <Switch title="Hide hot runs" hint={`Leaves out runs at ${HOT_RUN_C}°C or more. Runs with no temperature stay in.`} checked={filters.hot} onChange={hot => set({ hot })} />
        </div>
      )}
      <div className="field">
        <Switch title="Show hidden runs" hint="Runs you hid, for example for bad GPS" checked={filters.showHidden} onChange={showHidden => set({ showHidden })} />
      </div>
      {!isDefault(filters) && (
        <div className="filter-panel-foot">
          <button type="button" className="btn btn-quiet" onClick={() => onChange(defaultFilters())}>Clear all filters</button>
        </div>
      )}
    </section>
  );
}
