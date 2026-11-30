// Estimates from pace alone (no heart rate on a phone): training load and race predictions.
import type { Dataset } from './types';
import { DISTANCES, distanceByKey } from './distances';
import { bestSummary, progression } from './rankings';

const FITNESS_DAYS = 42;
const FATIGUE_DAYS = 7;
/** Threshold pace is roughly 5k pace plus 4%. */
const THRESHOLD_FROM_5K = 1.04;
const DEFAULT_5K_S = 1800;
const RIEGEL_EXPONENT = 1.06;
const PREDICT_WINDOW_DAYS = 56;
const DAY_MS = 86_400_000;
/** Start the averages this many fitness spans early, so the chart's left edge isn't a false ramp. */
const WARM_UP_SPANS = 3;

const fiveK = distanceByKey('5k') ?? DISTANCES[1];

export interface LoadDay {
  date: Date;
  fitness: number;
  fatigue: number;
  load: number;
}

export function trainingLoad(ds: Dataset, days = 84): LoadDay[] {
  const thresholdPace = ((bestSummary(ds, fiveK)?.time ?? DEFAULT_5K_S) / 5) * THRESHOLD_FROM_5K;
  const loadByDay = new Map<string, number>();
  for (const r of ds.runs) {
    // Manual entries can have no moving time; they would divide by zero and poison every day after.
    if (ds.hidden.has(r.id) || r.distM <= 0 || r.moving <= 0) continue;
    const intensity = thresholdPace / (r.moving / (r.distM / 1000));
    const load = (r.moving / 3600) * intensity * intensity * 100;
    const key = r.date.toDateString();
    loadByDay.set(key, (loadByDay.get(key) ?? 0) + load);
  }
  const out: LoadDay[] = [];
  let fitness = 0, fatigue = 0;
  const showFrom = ds.now.getTime() - days * DAY_MS;
  const d = new Date(ds.now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - days - FITNESS_DAYS * WARM_UP_SPANS);
  for (; d <= ds.now; d.setDate(d.getDate() + 1)) {
    const load = loadByDay.get(d.toDateString()) ?? 0;
    fitness += (load - fitness) / FITNESS_DAYS;
    fatigue += (load - fatigue) / FATIGUE_DAYS;
    if (d.getTime() >= showFrom) out.push({ date: new Date(d), fitness, fatigue, load });
  }
  return out;
}

export interface Prediction {
  baseTime: number;
  baseDate: Date;
  tenK: number;
  half: number;
}

/** Riegel's formula from the best 5k in the last 8 weeks. */
export function predict(ds: Dataset): Prediction | null {
  const from = ds.now.getTime() - PREDICT_WINDOW_DAYS * DAY_MS;
  const recent = progression(ds, fiveK).filter(x => x.date.getTime() >= from);
  if (!recent.length) return null;
  const base = recent.reduce((x, y) => (y.time < x.time ? y : x));
  const riegel = (m: number) => base.time * Math.pow(m / fiveK.m, RIEGEL_EXPONENT);
  return { baseTime: base.time, baseDate: base.date, tenK: riegel(10000), half: riegel(21097) };
}
