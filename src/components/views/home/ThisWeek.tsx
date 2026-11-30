'use client';
import { useState } from 'react';
import { useDataset } from '@/lib/data/DataProvider';
import { thisWeek, weeks } from '@/core/weeks';
import { fmtDate, KM_PER_MI, WEEKDAYS } from '@/core/format';
import { Icon } from '@/components/ui/Icon';

/** Warn when the week is this far ahead of usual by the same day. */
const AHEAD_WARN = 0.25;

export function ThisWeek() {
  const { ds, edits } = useDataset();
  const [showWeeks, setShowWeeks] = useState(false);
  const wk = thisWeek(ds);
  const list = weeks(ds, 12);
  const toUnit = (km: number) => (edits.units === 'mi' ? km / KM_PER_MI : km);
  const unit = edits.units;
  const maxKm = Math.max(1, ...list.map(w => w.km), wk.usualKm) * 1.1;
  const dayName = WEEKDAYS[wk.dayIdx];
  const ahead = wk.usualKm > 0 ? wk.km / wk.usualKm - 1 : 0;
  // Your own long-run length (1.5x your usual run), not a fixed number. Unknown with few runs.
  const longKm = Number.isFinite(ds.longThresholdM) ? ds.longThresholdM / 1000 : null;
  const projected = longKm === null ? null : wk.km + longKm;
  const overAvg = projected !== null && wk.avgFullKm > 0 ? Math.round((projected / wk.avgFullKm - 1) * 100) : 0;

  return (
    <section aria-labelledby="week-h">
      <div className="section-head">
        <h2 id="week-h">This week</h2>
        <button type="button" className="link" onClick={() => setShowWeeks(s => !s)} aria-expanded={showWeeks} aria-controls="week-bars">
          {showWeeks ? 'Hide weeks' : 'Last 12 weeks'}
        </button>
      </div>
      <div className="panel">
        <p><span className="num week-km">{toUnit(wk.km).toFixed(1)}</span> <b className="muted">{unit} so far</b></p>
        <p className="muted">Usually {toUnit(wk.usualKm).toFixed(1)} {unit} by {dayName}</p>
        <div className="week-lane" role="img" aria-label={`${toUnit(wk.km).toFixed(1)} ${unit} so far, usually ${toUnit(wk.usualKm).toFixed(1)} by now`}>
          <div className="week-fill" style={{ width: `${Math.min(100, (wk.km / maxKm) * 100)}%` }} />
          {wk.usualKm > 0 && <div className="week-usual" style={{ left: `${(wk.usualKm / maxKm) * 100}%` }}><span>usual</span></div>}
        </div>
        {ahead >= AHEAD_WARN && projected !== null && overAvg > 0 && (
          <div className="notice">
            <Icon name="alert" />
            <p>
              <b>{Math.round(ahead * 100)}% ahead of your usual by {dayName}.</b> With a long run as normal, this week ends
              near {Math.round(toUnit(projected))} {unit}, about {overAvg}% above your 4-week average. Easing off is the safer choice.
            </p>
          </div>
        )}
        {showWeeks && (
          <div className="week-bars" id="week-bars" role="img" aria-label={`Weekly distance for 12 weeks, from ${toUnit(list[0].km).toFixed(0)} to ${toUnit(list[list.length - 1].km).toFixed(0)} ${unit}`}>
            {wk.avgFullKm > 0 && <div className="week-avg" style={{ bottom: `${(wk.avgFullKm / maxKm) * 100}%` }} />}
            {list.map((w, i) => (
              <div key={w.start.getTime()} className={`bar ${w.current ? 'current' : ''}`}>
                <i style={{ height: `${(w.km / maxKm) * 100}%`, animationDelay: `${i * 35}ms` }} />
                {/* Every third week is labelled: twelve dates don't fit side by side on a phone. */}
                {(list.length - 1 - i) % 3 === 0 && <span>{fmtDate(w.start, { day: 'numeric', month: 'short' })}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
