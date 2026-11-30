'use client';
// Every run, newest first, grouped by month.
import Link from 'next/link';
import { useDataset } from '@/lib/data/DataProvider';
import { fmtDate, fmtDist, fmtPace, fmtTime } from '@/core/format';
import { paceOf } from '@/core/track';
import type { Run } from '@/core/types';

export function RunsView() {
  const { ds, edits } = useDataset();
  const runs = [...ds.runs].reverse();
  const months = new Map<string, Run[]>();
  for (const r of runs) {
    const key = fmtDate(r.date, { month: 'long', year: 'numeric' });
    months.set(key, [...(months.get(key) ?? []), r]);
  }
  return (
    <div className="view-in runs">
      <h1 className="page-title">Runs</h1>
      <p className="muted">{runs.length} {runs.length === 1 ? 'run' : 'runs'}</p>
      {runs.length === 0 && <div className="panel empty"><p>No runs yet.</p></div>}
      {[...months.entries()].map(([month, list]) => (
        <section key={month} aria-label={month}>
          <h2 className="month">{month}</h2>
          {list.map(r => (
            <Link key={r.id} className="run-row" href={`/r/${r.id}`}>
              <span className="run-date"><b>{r.date.getDate()}</b><small>{fmtDate(r.date, { weekday: 'short' })}</small></span>
              <span>
                <span className="name">
                  {r.name}
                  {ds.races.has(r.id) && <span className="tag race">Race</span>}
                  {ds.hidden.has(r.id) && <span className="tag">Hidden</span>}
                </span>
                <span className="meta">{fmtPace(paceOf(r), edits.units)}{r.tempC !== null ? ` · ${r.tempC}°C` : ''}</span>
              </span>
              <span className="right">
                <span className="num">{fmtDist(r.distM, edits.units)}</span><br />
                <span className="meta">{fmtTime(r.elapsed)}</span>
              </span>
            </Link>
          ))}
        </section>
      ))}
    </div>
  );
}
