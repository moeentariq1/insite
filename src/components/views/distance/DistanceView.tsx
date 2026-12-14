'use client';
// Distance page: tabs, best, 3-month trend, filters, progression chart, ranked list, compare picker.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useDataset } from '@/lib/data/DataProvider';
import { customDistance, DISTANCES, distanceByKey } from '@/core/distances';
import { bestSummary, periodCompare, progression, ranked } from '@/core/rankings';
import { fmtDay, fmtTime } from '@/core/format';
import { distanceHref, parseFilters } from '@/lib/filters-url';
import type { Filters } from '@/core/types';
import { ProgressionChart } from '@/components/charts/ProgressionChart';
import { Switch } from '@/components/ui/Controls';
import { FilterBar } from './FilterBar';
import { FilterPanel } from './FilterPanel';
import { RankedList } from './RankedList';
import { DistanceEmpty } from './DistanceEmpty';
import { CustomDistanceForm } from './CustomDistanceForm';
import { ComparePair } from '@/components/views/compare/ComparePair';

export function DistanceView() {
  const { ds, edits, updateEdits } = useDataset();
  const params = useParams<{ dist: string }>();
  const search = useSearchParams();
  const router = useRouter();
  // Filters start closed on every screen size; the Filters button opens and closes them.
  const [panelOpen, setPanelOpen] = useState(false);
  const [heat, setHeat] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  const isCustom = params.dist === 'custom';
  const custom = isCustom ? customDistance(Number(search.get('m'))) : null;
  const dist = custom ?? distanceByKey(params.dist) ?? DISTANCES[3];
  // Every distance the runner has reached (or chose to show), so a Marathon tab appears only after one.
  const longest = useMemo(() => ds.runs.reduce((m, r) => Math.max(m, r.distM), 0), [ds]);
  const tabs = DISTANCES.filter(d => edits.shownDistances.includes(d.key) || d.key === dist.key || longest >= d.near[0]);
  const query = search.toString();
  // Memoised so ticking a run doesn't replay the chart's draw-in.
  const filters = useMemo(() => parseFilters(new URLSearchParams(query)), [query]);
  const list = useMemo(() => ranked(ds, dist, filters, { heat }), [ds, dist, filters, heat]);
  const points = useMemo(() => progression(ds, dist, filters), [ds, dist, filters]);
  const summary = useMemo(() => bestSummary(ds, dist, filters), [ds, dist, filters]);
  const period = useMemo(() => periodCompare(ds, dist), [ds, dist]);
  const hasWeather = ds.runs.some(r => r.tempC !== null);

  const setFilters = (f: Filters) => {
    setSelected([]);
    router.replace(distanceHref(dist, f), { scroll: false });
  };
  const toggle = (id: string) => setSelected(s => (s.includes(id) ? s.filter(x => x !== id) : s.length < 2 ? [...s, id] : s));
  const vsBest = (id: string) => { if (summary && summary.run.id !== id) setSelected([id, summary.run.id]); };
  const pairA = selected.length === 2 ? ds.runs.find(r => r.id === selected[0]) : undefined;
  const pairB = selected.length === 2 ? ds.runs.find(r => r.id === selected[1]) : undefined;
  const pairKey = pairA && pairB ? `${pairA.id}:${pairB.id}` : '';
  // Bring a new comparison into view, from its run pickers down, so the result is on screen and not just the heading.
  // Changing the runs inside it doesn't jump the page.
  const pairOpen = pairKey !== '';
  useEffect(() => {
    if (!pairOpen) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = document.querySelector('#inline-compare .run-picks') ?? document.getElementById('inline-compare');
    target?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }, [pairOpen]);

  const waiting = isCustom && custom === null;
  // The tab row scrolls sideways on phones; keep the open tab in view (Custom sits at the end).
  useEffect(() => {
    document.querySelector('.tabs [aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [dist.key, isCustom]);

  return (
    <div className="view-in distance">
      <header className="page-head">
        <h1 className="page-title">Bests</h1>
        <p className="muted page-intro">
          Your fastest time at each distance, taken from every run long enough to contain it. Pick a distance, narrow
          the runs with the filters, and tick any two runs to compare them side by side.
        </p>
      </header>

      <nav className="tabs" aria-label="Distance">
        {tabs.map(d => (
          <Link key={d.key} href={distanceHref(d, filters)} aria-current={!isCustom && d.key === dist.key ? 'page' : undefined} scroll={false}>{d.label}</Link>
        ))}
        <Link href={custom ? distanceHref(custom, filters) : '/d/custom'} aria-current={isCustom ? 'page' : undefined} scroll={false}>Custom</Link>
      </nav>

      {isCustom && <CustomDistanceForm current={custom} units={edits.units} onPick={d => { setSelected([]); router.replace(distanceHref(d, filters), { scroll: false }); }} />}

      {!waiting && <>
      <div className="dist-hero">
        <div>
          <h2 className="sr">{dist.label} times</h2>
          {summary
            ? <><span className="num hero-time">{fmtTime(summary.time)}</span><p>Best {dist.label} · {fmtDay(summary.date)} · {summary.attempts} {summary.attempts === 1 ? 'attempt' : 'attempts'}{ds.timing === 'moving' ? ' · moving time' : ''}</p></>
            : <><span className="num hero-time faint">-</span><p>No {dist.label} yet</p></>}
        </div>
        {period.recent !== null && period.before !== null && (
          <p className="period">
            Last 3 months <b className="num">{fmtTime(period.recent)}</b>, the 3 before <b className="num">{fmtTime(period.before)}</b>.{' '}
            {period.before - period.recent > 0 ? `${fmtTime(period.before - period.recent)} quicker.` : 'Not faster yet.'}
          </p>
        )}
      </div>

      <FilterBar ds={ds} dist={dist} filters={filters} count={list.count} open={panelOpen} panelId="filter-panel" onToggle={() => setPanelOpen(o => !o)} onChange={setFilters} />
      <FilterPanel id="filter-panel" open={panelOpen} ds={ds} dist={dist} filters={filters} onChange={setFilters} timing={edits.timing} onTiming={timing => updateEdits(e => ({ ...e, timing }))} />

      {list.rows.length === 0 ? <DistanceEmpty ds={ds} dist={dist} filters={filters} units={edits.units} onClear={setFilters} /> : (
        <div className="dist-body">
          <section className="panel chart-panel" aria-label="Progression">
            <ProgressionChart points={points} onPick={p => router.push(`/r/${p.run.id}`)} />
            <p className="chart-note">Each dot is one attempt. The line is your best so far. Faster is higher.</p>
          </section>
          <section className="ranked" aria-labelledby="ranked-h">
            <div className="section-head">
              <h2 id="ranked-h">Ranked</h2>
              {hasWeather && <Switch title="Adjust for heat" hint="As if run at 15°C" checked={heat} onChange={setHeat} />}
            </div>
            <p className="muted note ranked-intro">
              Every {dist.label} you have run, fastest first. A {dist.label} inside a longer run counts too, from wherever it was
              quickest. Tick two runs to compare them.
            </p>
            {heat && <p className="muted note">Times shown as if run at 15°C. An estimate, about 0.6% per degree above 15°C.</p>}
            <RankedList ds={ds} dist={dist} rows={list.rows} units={edits.units} selected={selected} onToggle={toggle} onVsBest={vsBest} />
            {selected.length === 1 && (
              <div className="compare-bar" role="status">
                <span>Pick one more run</span>
                <button type="button" className="btn btn-quiet" onClick={() => setSelected([])}>Clear</button>
              </div>
            )}
          </section>
        </div>
      )}

      {pairA && pairB && (
        <section id="inline-compare" className="inline-compare" aria-labelledby="inline-compare-h">
          <div className="section-head">
            <h2 id="inline-compare-h">Comparing two {dist.label}s</h2>
            <button type="button" className="btn btn-quiet" onClick={() => setSelected([])}>Close</button>
          </div>
          <ComparePair
            a={pairA} b={pairB} dist={dist} headingLevel={2}
            actions={{
              pickA: id => setSelected([id, pairB.id]),
              pickB: id => setSelected([pairA.id, id]),
              swap: () => setSelected([pairB.id, pairA.id]),
              lastSimilar: id => setSelected([pairA.id, id]),
            }}
          />
        </section>
      )}

      </>}

    </div>
  );
}
