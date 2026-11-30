'use client';
// Type any distance (in the runner's units) to rank every attempt at it, like the built-in tabs.
import { useId, useState, type FormEvent } from 'react';
import type { Distance, Units } from '@/core/types';
import { customDistance, CUSTOM_MAX_M, CUSTOM_MIN_M } from '@/core/distances';
import { KM_PER_MI } from '@/core/format';

const QUICK_KM = [2, 8, 20, 30] as const;

function toMetres(text: string, units: Units): number {
  const n = Number(text.trim().replace(',', '.'));
  return n * 1000 * (units === 'mi' ? KM_PER_MI : 1);
}

function fromMetres(m: number, units: Units): string {
  const v = m / 1000 / (units === 'mi' ? KM_PER_MI : 1);
  return String(Number(v.toFixed(2)));
}

export function CustomDistanceForm({ current, units, onPick }: { current: Distance | null; units: Units; onPick(d: Distance): void }) {
  const id = useId();
  const [text, setText] = useState(current ? fromMetres(current.m, units) : '');
  const [error, setError] = useState<string | null>(null);
  const unit = units === 'mi' ? 'miles' : 'km';
  const min = fromMetres(CUSTOM_MIN_M, units), max = fromMetres(CUSTOM_MAX_M, units);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const d = customDistance(toMetres(text, units));
    if (!d) { setError(`Type a distance from ${min} to ${max} ${unit}.`); return; }
    setError(null);
    onPick(d);
  };

  return (
    <section className="custom-dist panel" aria-labelledby={`${id}-h`}>
      <h1 id={`${id}-h`} className="panel-title">Any distance</h1>
      <p className="muted">Type a distance and every run that reached it is ranked, the same way as the 5k: the fastest stretch of that length inside each run.</p>
      <form className="custom-dist-row" onSubmit={submit} noValidate>
        <label className="sr" htmlFor={`${id}-in`}>Distance in {unit}</label>
        <input
          id={`${id}-in`} className="input" inputMode="decimal" autoComplete="off" placeholder={`e.g. 8`} value={text}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined}
          onChange={e => setText(e.target.value)}
        />
        <span className="custom-dist-unit" aria-hidden="true">{unit}</span>
        <button type="submit" className="btn btn-primary">Rank</button>
      </form>
      {error && <p id={`${id}-e`} className="agree-error" role="alert">{error}</p>}
      {units === 'km' && (
        <div className="btn-row custom-dist-quick">
          {QUICK_KM.map(km => {
            const d = customDistance(km * 1000);
            return d && <button key={km} type="button" className="btn btn-quiet" onClick={() => { setText(String(km)); setError(null); onPick(d); }}>{km}k</button>;
          })}
        </div>
      )}
    </section>
  );
}
