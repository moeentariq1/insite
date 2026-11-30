'use client';
// The runner's own marks on a run: compare, race, hide, confirm a fast stretch.
import Link from 'next/link';
import { useDataset } from '@/lib/data/DataProvider';
import type { Run } from '@/core/types';
import { Switch } from '@/components/ui/Controls';
import { Icon } from '@/components/ui/Icon';
import { bestSummary } from '@/core/rankings';
import { distanceByKey } from '@/core/distances';

const toggleIn = (list: string[], id: string, on: boolean) => (on ? [...new Set([...list, id])] : list.filter(x => x !== id));

export function RunActions({ run, suspect, similarId }: { run: Run; suspect: boolean; similarId: string | null }) {
  const { ds, updateEdits } = useDataset();
  const fiveK = distanceByKey('5k');
  const best = fiveK ? bestSummary(ds, fiveK) : null;
  // Comparing the best 5k with itself is a dead end, so the button only shows on other runs.
  const vsBest = best !== null && best.run.id !== run.id;
  return (
    <section className="section" aria-labelledby="actions-h">
      <div className="section-head"><h2 id="actions-h">This run</h2></div>
      {run.track && (
        <div className="btn-row" style={{ marginBottom: 8 }}>
          {similarId && <Link className="btn" href={`/c/${run.id}/${similarId}`}><Icon name="swap" size={18} /> vs last similar</Link>}
          {vsBest && <Link className="btn" href={`/c/${run.id}/best-5k`}>vs best 5k</Link>}
        </div>
      )}
      <div className="panel">
        <Switch
          title="This was a race" hint="Races get their own filter on every distance page."
          checked={ds.races.has(run.id)}
          onChange={on => updateEdits(e => ({ ...e, raceMarks: { ...e.raceMarks, [run.id]: on } }))}
        />
        <Switch
          title="Hide from bests" hint="For runs with bad GPS. Left out of your bests and weekly totals."
          checked={ds.hidden.has(run.id)}
          onChange={on => updateEdits(e => ({ ...e, hidden: toggleIn(e.hidden, run.id, on) }))}
        />
        {(suspect || ds.confirmed.has(run.id)) && (
          <Switch
            title="The fast stretch is real" hint="Counts this run's times as bests."
            checked={ds.confirmed.has(run.id)}
            onChange={on => updateEdits(e => ({ ...e, confirmed: toggleIn(e.confirmed, run.id, on) }))}
          />
        )}
      </div>
    </section>
  );
}
