'use client';
import Link from 'next/link';
import { useDataset } from '@/lib/data/DataProvider';
import type { LatestContext } from '@/core/latest';
import { MENTION_TOP_N } from '@/core/latest';
import { fmtDay, fmtDist, fmtPace, fmtSecs, fmtTime, ordinal } from '@/core/format';
import { paceOf } from '@/core/track';
import { Icon } from '@/components/ui/Icon';
import { RollNumber, usePhotoFinish } from '@/components/motion/Lights';

export function LatestCard({ ctx }: { ctx: LatestContext }) {
  const { ds, edits } = useDataset();
  const { run, prev, paceDiff } = ctx;
  const units = edits.units;
  const pbRef = usePhotoFinish<HTMLDivElement>();
  const newBest = [...ctx.inside].reverse().find(x => x.newBest) ?? null;
  const alsoTop = ctx.inside.find(x => x !== newBest && x.rank <= MENTION_TOP_N) ?? null;
  const routeKey = ds.routeOf.get(run.id);
  const route = ds.routes.find(r => r.key === routeKey);
  const sameRoute = prev && ds.routeOf.get(prev.id) === routeKey;
  const diff = paceDiff === null ? 0 : Math.round(paceDiff);

  return (
    <section className="panel latest" aria-labelledby="latest-h">
      <p className="latest-when"><span className="latest-label">Latest run</span><Icon name="route" size={18} /> {fmtDay(run.date)} · {run.name}</p>
      <h1 className="latest-head" id="latest-h">
        {!prev ? 'Nothing similar to compare with yet' : diff === 0 ? <>Level with {fmtDay(prev.date)}</> : diff > 0
          ? <><em>{fmtSecs(diff)} faster</em> than {fmtDay(prev.date)}</>
          : <>{fmtSecs(diff)} slower than {fmtDay(prev.date)}</>}
      </h1>
      {prev && (
        <p className="latest-sub">
          {sameRoute ? `Same route${route ? ` (${route.name})` : ''}` : 'A run of similar length'}, {fmtDist(run.distM, units)} against {fmtDist(prev.distM, units)}. Compared on average pace.
        </p>
      )}
      <div className="latest-stats">
        <Stat value={fmtDist(run.distM, units, 2)} label="distance" />
        <Stat value={fmtTime(run.elapsed)} label={ds.timing === 'moving' ? 'moving time' : 'time'} />
        <Stat value={fmtPace(paceOf(run), units)} label="pace" />
        {run.tempC !== null && <Stat value={`${run.tempC}°C`} label="feels like" />}
      </div>
      {newBest ? (
        <div className="pb-strip photo-finish" ref={pbRef}>
          <RollNumber value={fmtTime(newBest.time)} className="pb-time" />
          <p>
            New {newBest.dist.label} best
            <small>
              {newBest.beat ? `${fmtSecs(newBest.beat)} faster than your old best` : 'Your first one'}
              {alsoTop && ` · also ${alsoTop.newBest ? `a new ${alsoTop.dist.label} best` : `your ${ordinal(alsoTop.rank)} fastest ${alsoTop.dist.label}`}`}
            </small>
          </p>
        </div>
      ) : alsoTop && (
        <p className="top-line">{ordinal(alsoTop.rank)} fastest {alsoTop.dist.label} of {alsoTop.of}</p>
      )}
      <div className="btn-row" style={{ marginTop: 16 }}>
        {prev && <Link className="btn magnetic" href={`/c/${run.id}/${prev.id}`}><Icon name="swap" size={18} /> vs last similar</Link>}
        {newBest
          ? <Link className="btn btn-primary magnetic" href={`/d/${newBest.dist.key}`}>See all {newBest.dist.label} times</Link>
          : <Link className="btn magnetic" href={`/r/${run.id}`}>Run details</Link>}
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return <div className="stat"><span className="num">{value}</span><small>{label}</small></div>;
}
