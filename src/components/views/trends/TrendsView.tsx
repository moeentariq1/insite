'use client';
// Estimates from pace alone (fitness and fatigue, what your 5k suggests), and where you run.
import { useDataset } from '@/lib/data/DataProvider';
import { trainingLoad, predict } from '@/core/trends';
import { fmtDate, fmtTime } from '@/core/format';
import { LoadChart } from '@/components/charts/LoadChart';
import { PlacesTeaser } from '@/components/views/places/PlacesTeaser';

/** Below this the averages are mostly noise from one or two runs. */
const MIN_FITNESS_TO_SAY = 5;

export function TrendsView() {
  const { ds } = useDataset();
  const days = trainingLoad(ds);
  const prediction = predict(ds);
  const last = days.at(-1);
  const form = last ? last.fitness - last.fatigue : 0;

  return (
    <div className="view-in trends">
      <h1 className="page-title">Trends</h1>
      <p className="muted">Estimates from pace alone. With no heart rate, treat them as a rough guide.</p>

      <section className="section panel" aria-labelledby="load-h">
        <div className="section-head"><h2 id="load-h">Fitness and fatigue</h2></div>
        <div className="legend small">
          <span className="key fit">Fitness, 6-week average</span>
          <span className="key fat">Fatigue, 1-week average</span>
        </div>
        <LoadChart days={days} />
        {last && (
          <p className="muted">
            {last.fitness < MIN_FITNESS_TO_SAY
              ? 'Not enough running in the last few weeks to say much yet.'
              : form >= 0
              ? 'Fitness is above fatigue: you are carrying your training well.'
              : 'Fatigue is above fitness: a recent jump in running. An easy few days lets it settle.'}
          </p>
        )}
      </section>

      <section className="section panel" aria-labelledby="predict-h">
        <div className="section-head"><h2 id="predict-h">What your 5k suggests</h2></div>
        {prediction ? (
          <>
            <div className="predict">
              <div className="predict-row"><span>5k, best of the last 8 weeks ({fmtDate(prediction.baseDate)})</span><span className="num">{fmtTime(prediction.baseTime)}</span></div>
              <div className="predict-row"><span>10k</span><span className="num">{fmtTime(prediction.tenK)}</span></div>
              <div className="predict-row"><span>Half marathon</span><span className="num">{fmtTime(prediction.half)}</span></div>
            </div>
            <p className="faint small">Riegel&apos;s formula. Assumes you have trained for the longer distance; most runners are slower on their first try.</p>
          </>
        ) : <p className="muted">Run a 5k in the next 8 weeks to see predictions.</p>}
      </section>
      <PlacesTeaser />
    </div>
  );
}
