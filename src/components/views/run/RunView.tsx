'use client';
// One run: summary, bests inside it, pace over distance, km splits, and the runner's own marks.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useDataset } from '@/lib/data/DataProvider';
import { DISTANCES } from '@/core/distances';
import { defaultFilters } from '@/core/filters';
import { ranked } from '@/core/rankings';
import { similarTo } from '@/core/latest';
import { bestWindow, gpsSuspect, paceOf, splits } from '@/core/track';
import { fmtClock, fmtDay, fmtDist, fmtPace, fmtTime, ordinal } from '@/core/format';
import { PaceChart } from '@/components/charts/PaceChart';
import { Icon } from '@/components/ui/Icon';
import { RunActions } from './RunActions';

/** Stopped time is worth mentioning once it passes this many seconds. */
const STOPPED_NOTE_S = 15;

export function RunView() {
  const { ds, edits, mode } = useDataset();
  const { id } = useParams<{ id: string }>();
  const run = ds.runs.find(r => r.id === id);
  if (!run) {
    return (
      <div className="panel empty">
        <h1>Run not found</h1>
        <p>It may have been deleted on Strava, or it is older than this browser keeps.</p>
        <Link className="btn" href="/runs">All runs</Link>
      </div>
    );
  }
  const units = edits.units;
  const sp = splits(run);
  const stopped = run.elapsed - run.moving;
  const suspect = gpsSuspect(run, ds.confirmed);
  const similar = similarTo(ds, run);
  // Ranked against visible runs only, so the rank matches the bests board.
  const hidden = ds.hidden.has(run.id);
  const inside = DISTANCES.flatMap(d => {
    const row = ranked(ds, d, defaultFilters()).rows.find(x => x.run.id === run.id && !x.near);
    if (row) return [{ d, time: row.time, note: row.rank === null ? 'not counted' : row.rank === 1 ? 'your best' : `${ordinal(row.rank)} fastest` }];
    const w = hidden ? bestWindow(run, d.m) : null;
    return w ? [{ d, time: w.time, note: 'hidden, not ranked' }] : [];
  });

  return (
    <div className="view-in run">
      <Link className="btn btn-quiet back" href="/runs"><Icon name="back" size={18} /> Runs</Link>
      <p className="latest-when">{fmtDay(run.date)} · {fmtClock(run.date)}</p>
      <h1 className="page-title">{run.name}</h1>
      {mode === 'strava' && (
        <a className="view-on-strava" href={`https://www.strava.com/activities/${run.id}`} target="_blank" rel="noopener noreferrer">View on Strava</a>
      )}
      <div className="kv">
        <div className="stat"><span className="num">{fmtDist(run.distM, units, 2)}</span><small>distance</small></div>
        <div className="stat"><span className="num">{fmtTime(run.elapsed)}</span><small>{ds.timing === 'moving' ? 'moving time' : `time${stopped > STOPPED_NOTE_S ? `, incl. ${fmtTime(stopped)} stopped` : ''}`}</small></div>
        <div className="stat"><span className="num">{fmtPace(paceOf(run), units)}</span><small>pace</small></div>
        {run.tempC !== null && <div className="stat"><span className="num">{run.tempC}°C</span><small>temperature</small></div>}
      </div>

      {suspect && (
        <div className="notice">
          <Icon name="alert" />
          <p><b>This run has a stretch that looks too fast.</b> Usually a GPS jump. Its times stay out of your bests until you confirm them below.</p>
        </div>
      )}

      {inside.length > 0 && (
        <section className="section" aria-labelledby="inside-h">
          <div className="section-head"><h2 id="inside-h">Bests inside this run</h2></div>
          <div className="bests-inside">
            {inside.map(({ d, time, note }) => (
              <Link key={d.key} className="tag" href={`/d/${d.key}`}>{d.label} {fmtTime(time)} · {note}</Link>
            ))}
          </div>
        </section>
      )}

      {run.track ? (
        <section className="section panel" aria-labelledby="pace-h">
          <div className="section-head"><h2 id="pace-h">Pace</h2></div>
          <PaceChart run={run} splits={sp} units={units} />
        </section>
      ) : (
        <p className="muted section">No distance-over-time data for this run (entered by hand, or no GPS), so no splits or comparisons.</p>
      )}

      <RunActions run={run} suspect={suspect} similarId={similar?.id ?? null} />
    </div>
  );
}
