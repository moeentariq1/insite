'use client';
import Link from 'next/link';
import { useDataset } from '@/lib/data/DataProvider';
import { DISTANCES } from '@/core/distances';
import { bestSummary } from '@/core/rankings';
import { ago, fmtDate, fmtSecs, fmtTime } from '@/core/format';
import { Sparkline } from '@/components/charts/Sparkline';

/** A results board of bests, one bib-style tile per distance. */
export function BestsBoard() {
  const { ds, edits } = useDataset();
  const rows = DISTANCES.filter(d => edits.shownDistances.includes(d.key))
    .map(d => ({ d, s: bestSummary(ds, d) }))
    .filter((x): x is { d: typeof x.d; s: NonNullable<typeof x.s> } => x.s !== null);

  return (
    <section aria-labelledby="bests-h">
      <div className="section-head"><h2 id="bests-h">Your bests</h2>{rows[0] && <Link href={`/d/${rows[0].d.key}`}>All distances</Link>}</div>
      {rows.length === 0 ? (
        <div className="panel empty"><p>Your bests show up here after your first 1k.</p></div>
      ) : (
        <div className="board">
          {rows.map(({ d, s }) => (
            <Link key={d.key} className="board-row" href={`/d/${d.key}`}>
              <span className="board-dist">{d.label}</span>
              <span>
                <span className="num board-time">{fmtTime(s.time)}</span><br />
                <span className="board-meta">
                  {fmtDate(s.date)}
                  {s.change !== null && Math.round(s.change) < 0 && <> · <b>{fmtSecs(s.change)} faster than before</b></>}
                  {' '}· set {ago(s.date, ds.now)}
                </span>
              </span>
              <Sparkline points={s.points} />
            </Link>
          ))}
          <p className="board-key">
            <span className="key-line" aria-hidden="true" /> Your best over time: the line steps up each time you set a new one.{' '}
            <span className="key-dot a" aria-hidden="true" /> Where it stands now.
          </p>
        </div>
      )}
    </section>
  );
}
