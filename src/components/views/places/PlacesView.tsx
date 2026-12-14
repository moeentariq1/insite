'use client';
// Where your runs start: each town's share of runs, distance and time. Towns are named on this device.
import { useMemo, useState } from 'react';
import { useDataset } from '@/lib/data/DataProvider';
import { useTownRows } from '@/lib/places/towns';
import { applyFilters, defaultFilters } from '@/core/filters';
import { summarisePlaces } from '@/core/places';
import { PERIOD_LABELS } from '@/lib/filters-url';
import type { Period } from '@/core/types';
import { Segmented } from '@/components/ui/Controls';
import { PlaceRow } from './PlaceRow';
import { placeLabel } from './place-label';

const PERIOD_CHOICES: readonly Period[] = ['4w', '3m', 'year', 'all'];

export function PlacesView() {
  const { ds, edits, updateEdits, mode } = useDataset();
  const [period, setPeriod] = useState<Period>('all');
  // Tiles for every run, so changing the period never fetches again.
  const { state, retry } = useTownRows(ds.runs);
  const runs = useMemo(() => applyFilters(ds, { ...defaultFilters(), period }), [ds, period]);
  const places = useMemo(() => (state.status === 'ready' ? summarisePlaces(runs, state.rows) : []), [state, runs]);
  const countries = new Set(places.flatMap(p => (p.town ? [p.town.country] : [])));
  const top = places.find(p => p.kind === 'town');

  const rename = (key: string, name: string) => updateEdits(e => {
    const placeNames = { ...e.placeNames };
    if (name) placeNames[key] = name; else delete placeNames[key];
    return { ...e, placeNames };
  });

  if (mode === 'demo') {
    return (
      <div className="view-in places">
        <h1 className="page-title">Places</h1>
        <div className="panel empty">
          <h2>No places in the demo</h2>
          <p>Locations are removed from Moeen&apos;s runs. With your own runs, this page shows the cities and towns you run in.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="view-in places">
      <h1 className="page-title">Places</h1>
      <p className="muted">Where your runs start, matched to the nearest city or town on this device. Your location is never sent anywhere.</p>
      <div className="places-period">
        <Segmented<Period> label="Period" value={period} options={PERIOD_CHOICES.map(p => [p, PERIOD_LABELS[p]] as const)} onChange={setPeriod} />
      </div>

      {state.status === 'loading' && (
        <div className="skel" style={{ height: 220 }} role="status" aria-label="Finding cities and towns"><div className="bone big" /><div className="bone" /><div className="bone" /></div>
      )}
      {state.status === 'error' && (
        <div className="panel empty">
          <h2>Could not load city and town names</h2>
          <p>Check your connection and try again.</p>
          <button type="button" className="btn" onClick={retry}>Try again</button>
        </div>
      )}
      {state.status === 'ready' && places.length === 0 && (
        <div className="panel empty"><h2>No runs in this period</h2><p>Pick a longer period to see where you run.</p></div>
      )}
      {state.status === 'ready' && places.length > 0 && (
        <>
          {top && (
            <p className="places-lead">
              <em>{Math.round(top.share * 100)}%</em> of your runs start in {placeLabel(top, edits.placeNames)}.
            </p>
          )}
          <ol className="place-list panel">
            {places.map(p => (
              <PlaceRow
                key={`${p.key}:${edits.placeNames[p.key] ?? ''}`}
                place={p}
                label={placeLabel(p, edits.placeNames)}
                showCountry={countries.size > 1}
                units={edits.units}
                renamed={Boolean(edits.placeNames[p.key])}
                onRename={name => rename(p.key, name)}
              />
            ))}
          </ol>
          <p className="chart-note">
            Hidden runs are left out. City and town names from <a className="link" href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> (CC BY 4.0), cities and towns of 15,000 people or more.
          </p>
        </>
      )}
    </div>
  );
}
