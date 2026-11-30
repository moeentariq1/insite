'use client';
// One place: its share of runs as a bar, the totals, and renaming in place.
import { useState } from 'react';
import type { Place } from '@/core/places';
import type { Units } from '@/core/types';
import { fmtDist, fmtHours, fmtPace } from '@/core/format';
import { countryName } from './place-label';

interface Props {
  place: Place;
  label: string;
  showCountry: boolean;
  units: Units;
  renamed: boolean;
  onRename: (name: string) => void;
}

const MAX_NAME = 40;

export function PlaceRow({ place, label, showCountry, units, renamed, onRename }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(label);
  const pct = Math.round(place.share * 100);
  const pace = place.distM > 0 ? place.time / (place.distM / 1000) : null;
  const note = place.kind === 'no-gps' ? 'Treadmill runs and runs entered by hand.'
    : place.kind === 'away' ? 'Over 40 km from any city or town in the list.'
    : renamed && place.town ? `Near ${place.town.name}` : null;

  const save = () => {
    onRename(draft.trim().slice(0, MAX_NAME));
    setEditing(false);
  };

  return (
    <li className="place">
      <div className="place-top">
        {editing ? (
          <form className="place-rename" onSubmit={e => { e.preventDefault(); save(); }}>
            <label className="sr" htmlFor={`rename-${place.key}`}>New name for {label}</label>
            <input id={`rename-${place.key}`} className="input" value={draft} maxLength={MAX_NAME} autoFocus onChange={e => setDraft(e.target.value)} />
            <button type="submit" className="btn">Save</button>
            <button type="button" className="btn btn-quiet" onClick={() => { setDraft(label); setEditing(false); }}>Cancel</button>
          </form>
        ) : (
          <h3 className="place-name">
            {label}
            {showCountry && place.town && <span className="faint">, {countryName(place.town.country)}</span>}
          </h3>
        )}
        <p className="place-pct num">{pct}%</p>
      </div>
      <div className="place-bar" aria-hidden="true"><i style={{ '--w': `${Math.max(pct, 1)}%` }} /></div>
      <p className="place-stats">
        <b>{place.runs}</b> {place.runs === 1 ? 'run' : 'runs'} · <b>{fmtDist(place.distM, units)}</b> · {fmtHours(place.time)}
        {pace !== null && <> · {fmtPace(pace, units)} average</>}
      </p>
      {(note || (place.kind === 'town' && !editing)) && (
        <p className="place-foot">
          {note && <span className="faint">{note}</span>}
          {place.kind === 'town' && !editing && (
            <button type="button" className="link" onClick={() => { setDraft(label); setEditing(true); }}>Rename</button>
          )}
        </p>
      )}
    </li>
  );
}
