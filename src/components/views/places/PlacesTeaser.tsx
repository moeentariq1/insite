'use client';
// The top three places, for the Trends screen, with a link to all of them.
import Link from 'next/link';
import { useMemo } from 'react';
import { useDataset } from '@/lib/data/DataProvider';
import { useTownRows } from '@/lib/places/towns';
import { visibleRuns } from '@/core/dataset';
import { summarisePlaces } from '@/core/places';
import { fmtDist } from '@/core/format';
import { placeLabel } from './place-label';

const SHOWN = 3;

export function PlacesTeaser() {
  const { ds, edits } = useDataset();
  const { state } = useTownRows(ds.runs);
  const places = useMemo(
    () => (state.status === 'ready' ? summarisePlaces(visibleRuns(ds), state.rows).filter(p => p.kind === 'town').slice(0, SHOWN) : []),
    [state, ds],
  );
  if (state.status === 'error' || (state.status === 'ready' && places.length === 0)) return null;

  return (
    <section className="section panel" aria-labelledby="places-h">
      <div className="section-head"><h2 id="places-h">Where you run</h2><Link className="link" href="/places">All places</Link></div>
      {state.status === 'loading' ? (
        <div className="skel" style={{ height: 96 }}><div className="bone" /><div className="bone" /></div>
      ) : (
        <ul className="place-mini">
          {places.map(p => (
            <li key={p.key}>
              <span className="place-mini-name">{placeLabel(p, edits.placeNames)}</span>
              <span className="place-bar" aria-hidden="true"><i style={{ '--w': `${Math.max(Math.round(p.share * 100), 1)}%` }} /></span>
              <span className="num">{Math.round(p.share * 100)}% of runs</span>
              <span className="faint">{fmtDist(p.distM, edits.units, 0)} in all</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
