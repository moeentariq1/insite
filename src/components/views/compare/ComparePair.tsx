'use client';
// Two runs side by side: run pickers, plain-English headline, racing lights, gap chart, km splits with a bracket.
// Used by the Compare page and inline on the Bests page; the caller decides what picking a run does.
import { useDataset } from '@/lib/data/DataProvider';
import { isInsideLonger } from '@/core/distances';
import { bestSummary } from '@/core/rankings';
import { bestWindow, TRACK_STEP_M } from '@/core/track';
import { biggestKm, compareRuns } from '@/core/compare';
import { similarTo } from '@/core/latest';
import { fmtDate, fmtDay, fmtDist, fmtSecs, fmtStretch, fmtTime } from '@/core/format';
import type { Distance, Run } from '@/core/types';
import { GapChart } from '@/components/charts/GapChart';
import { Listbox } from '@/components/ui/Listbox';
import { Icon } from '@/components/ui/Icon';
import { KmStretch } from './KmStretch';

export interface PairActions {
  pickA(id: string): void;
  pickB(id: string): void;
  swap(): void;
  /** Only offered when no distance is set (comparing whole runs). */
  bestFiveK?(): void;
  /** Blue becomes the last run on the same route. */
  lastSimilar?(id: string): void;
}

interface Props {
  a: Run;
  b: Run;
  dist: Distance | null;
  actions: PairActions;
  /** h1 on the Compare page, h2 when inline on another page. */
  headingLevel: 1 | 2;
}

export function ComparePair({ a, b, dist, actions, headingLevel }: Props) {
  const { ds, edits } = useDataset();
  const units = edits.units;
  if (a.id === b.id) return <p className="panel empty">That is the same run twice. Pick a different one to compare.</p>;

  const wa = dist ? bestWindow(a, dist.m) : null;
  const wb = dist ? bestWindow(b, dist.m) : null;
  const cmp = compareRuns(a, b, { m: dist?.m ?? null, aStartM: wa?.startM ?? 0, bStartM: wb?.startM ?? 0 });
  if (!cmp) return <p className="panel empty">One of these runs has no distance data (entered by hand, or no GPS), so there is nothing to line up.</p>;

  const isBest = dist !== null && bestSummary(ds, dist)?.run.id === b.id;
  const isLatest = a.id === ds.runs.at(-1)?.id;
  const labelA = isLatest ? `Latest, ${fmtDate(a.date)}` : fmtDay(a.date);
  const labelB = `${isBest ? 'Best, ' : ''}${fmtDate(b.date)}`;
  // With a distance, the headline uses the same times as the ranked list (Strava's own bests),
  // so the two never disagree by a few seconds.
  const total = Math.round(wa && wb ? wb.time - wa.time : cmp.total);
  const big = biggestKm(cmp);
  const winner = total > 0 ? (isLatest ? 'Your latest run' : fmtDate(a.date)) : isBest ? 'Your best' : fmtDate(b.date);
  const head = total === 0 ? 'Dead level at the line.' : `${winner} was ${fmtSecs(total)} faster.`;
  const sub = Math.abs(Math.round(big.diff)) >= 3 ? `The biggest difference was km ${big.km} (${fmtSecs(big.diff)}).` : 'Even all the way through.';
  const stretch = (r: Run, startM: number | undefined) => dist && isInsideLonger(r.distM, dist)
    ? fmtStretch(dist.label, dist.m, r.distM, startM ?? 0, units) : fmtDist(cmp.lenM, units);
  const aIdx = Math.round((wa?.startM ?? 0) / TRACK_STEP_M);
  const aTimes = (a.track ?? []).slice(aIdx, aIdx + cmp.gap.length);
  // Either run can be swapped for any recent run long enough to line up. The current pair is
  // always in the list, even when older than the recent ones (the best often is).
  const minLen = dist?.m ?? Math.min(a.distM, b.distM) * 0.9;
  const recent = ds.runs.filter(r => r.track && r.distM >= minLen).slice(-60).reverse();
  const pool = [a, b].reduce((list, r) => (list.some(x => x.id === r.id) ? list : [r, ...list]), recent);
  const optionsWithout = (skip: string) => pool.filter(r => r.id !== skip)
    .map(r => ({ value: r.id, label: `${fmtDay(r.date)} · ${fmtDist(r.distM, units)}`, hint: fmtTime(r.elapsed) }));
  const similar = similarTo(ds, a);
  const bestFiveK = !dist ? actions.bestFiveK : undefined;
  const similarId = similar && similar.id !== b.id ? similar.id : null;
  const lastSimilar = similarId && actions.lastSimilar ? () => actions.lastSimilar?.(similarId) : undefined;
  const Head = headingLevel === 1 ? 'h1' : 'h2';
  const Sub = headingLevel === 1 ? 'h2' : 'h3';

  return (
    <>
      {/* Stays at the top while the comparison scrolls, so either run can be changed from anywhere in it. */}
      <div className="run-picks">
        <div className="run-pick a"><Listbox label="Yellow run" hideLabel value={a.id} options={optionsWithout(b.id)} onChange={actions.pickA} /></div>
        <div className="run-pick b"><Listbox label="Blue run" hideLabel value={b.id} options={optionsWithout(a.id)} onChange={actions.pickB} /></div>
        <button type="button" className="btn btn-quiet run-swap" onClick={actions.swap} aria-label="Swap yellow and blue">
          <Icon name="swap" size={18} />
        </button>
      </div>
      {(bestFiveK || lastSimilar) && (
        <div className="btn-row run-pick-actions">
          {bestFiveK && <button type="button" className="btn btn-quiet" onClick={bestFiveK}>Blue: best 5k</button>}
          {lastSimilar && <button type="button" className="btn btn-quiet" onClick={lastSimilar}>Blue: last similar</button>}
        </div>
      )}
      <Head className="cmp-head">{head}</Head>
      <p className="muted strong">{sub} Compared over {fmtDist(cmp.lenM, units, 2)}.</p>
      <p className="faint small">Yellow: {stretch(a, wa?.startM)}. Blue: {stretch(b, wb?.startM)}.</p>

      <div className="compare-grid">
        <section className="panel" aria-label="Gap along the run">
          <GapChart cmp={cmp} aTimes={aTimes} labelA={labelA} labelB={labelB} units={units} />
          <p className="chart-note">Drag along the chart to move the lights. Above the line, yellow was ahead.</p>
        </section>
        <KmStretch
          key={`${a.id}:${b.id}:${dist?.m ?? 'whole'}`}
          trackA={a.track ?? []} trackB={b.track ?? []} originA={wa?.startM ?? 0} originB={wb?.startM ?? 0}
          distM={dist?.m ?? null} fallbackRows={cmp.kmRows} labelA={labelA} labelB={labelB} units={units} heading={Sub}
        />
      </div>
    </>
  );
}
