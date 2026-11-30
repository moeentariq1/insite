// A made-up runner for the demo: starts in June, improves through the summer heat.
// Deterministic (same seed, same runs) and shifted by whole weeks so it always looks recent.
import type { Edits, Run, Track } from './types';
import { TRACK_STEP_M } from './track';
import { heatFactor } from './heat';
import { EMPTY_EDITS } from './dataset';

const SEED = 20261203;
const STORY_START = new Date('2026-06-01T00:00:00');
const STORY_NOW = new Date('2026-12-03T19:30:00');
const WEEK_MS = 7 * 86_400_000;
const MONTH_TEMP_C: Record<number, number> = { 5: 34, 6: 33, 7: 31, 8: 29, 9: 24, 10: 18, 11: 14 };

function mulberry32(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Kind = 'easy' | 'hard' | 'long';
interface Extra { name?: string; route?: string; race?: boolean; hidden?: boolean; noTrack?: boolean; stops?: number; glitchAtM?: number }

const ROUTE_NAMES: Record<string, string> = {
  park: 'Park loop', lake: 'Lake path', ridge: 'Ridge road', canal: 'Canal out and back', city: 'City 10K course',
};

/** Made-up start points for the sample routes: most near Guildford, long runs from Godalming, the race in London. */
const ROUTE_STARTS: Record<string, readonly [number, number]> = {
  park: [51.2338, -0.5704], lake: [51.2441, -0.5893], ridge: [51.2205, -0.5390], canal: [51.1859, -0.6105], city: [51.5079, -0.1281],
};

export interface SampleData {
  runs: Run[];
  edits: Edits;
  now: Date;
}

export function buildSampleData(realNow: Date = new Date()): SampleData {
  const rand = mulberry32(SEED);
  const between = (a: number, b: number) => a + (b - a) * rand();
  // Negative before the story date, so the sample never sits in the future.
  const weeksAhead = Math.floor((realNow.getTime() - STORY_NOW.getTime()) / WEEK_MS);
  const shift = (d: Date) => new Date(d.getTime() + weeksAhead * WEEK_MS);
  const runs: Run[] = [];
  const hidden: string[] = [];

  const easyPace = (date: Date) => {
    const p = Math.min(1, (date.getTime() - STORY_START.getTime()) / (STORY_NOW.getTime() - STORY_START.getTime()));
    return 455 - 75 * Math.pow(p, 0.8);
  };

  const makeTrack = (distM: number, pace: number, fade: number, stops: number, glitchAtM: number | null) => {
    const n = Math.round(distM / TRACK_STEP_M);
    const t: number[] = [0];
    const mv: number[] = [0];
    const stopAt = new Map<number, number>();
    for (let s = 0; s < stops; s++) stopAt.set(Math.floor(between(0.15, 0.85) * n), Math.round(between(8, 55)));
    let stopped = 0, drift = 0;
    for (let i = 1; i <= n; i++) {
      drift = (drift + (rand() - 0.5) * 0.004) * 0.985;
      let p = pace * (1 + fade * (i / n - 0.5) + drift + (rand() - 0.5) * 0.04);
      if (glitchAtM !== null && i * TRACK_STEP_M > glitchAtM && i * TRACK_STEP_M <= glitchAtM + 1000) p *= 0.62;
      let next = t[i - 1] + p / (1000 / TRACK_STEP_M);
      const pause = stopAt.get(i);
      mv.push(mv[i - 1] + (next - t[i - 1]));
      if (pause) { next += pause; stopped += pause; }
      t.push(next);
    }
    const round = (xs: number[]) => xs.map(x => Math.round(x * 10) / 10) as Track;
    return { track: round(t), movingTrack: round(mv), stopped };
  };

  const add = (date: Date, kind: Kind, distM: number, paceMul: number, extra: Extra = {}) => {
    const tempC = Math.round((MONTH_TEMP_C[date.getMonth()] ?? 20) + between(-3, 3));
    const pace = (easyPace(date) * paceMul * heatFactor(tempC)) / heatFactor(18);
    const fade = kind === 'long' ? 0.05 : kind === 'hard' ? -0.02 : 0.01;
    const stops = extra.stops ?? (kind === 'easy' ? Math.round(between(0, 2)) : 0);
    const { track, movingTrack, stopped } = makeTrack(distM, pace, fade, stops, extra.glitchAtM ?? null);
    const elapsed = track[track.length - 1];
    const h = date.getHours();
    const part = h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening';
    const id = `sample-${runs.length + 1}`;
    if (extra.hidden) hidden.push(id);
    runs.push({
      id, date: shift(date), name: extra.name ?? (kind === 'long' ? `${part} long run` : `${part} run`),
      distM, elapsed, moving: elapsed - stopped, tempC, markedRace: !!extra.race,
      start: extra.noTrack ? null : ROUTE_STARTS[extra.route ?? 'park'], track: extra.noTrack ? null : track, movingTrack: extra.noTrack ? null : movingTrack, stravaBests: null, routeName: ROUTE_NAMES[extra.route ?? 'park'],
    });
  };

  const at = (iso: string, hour: number) => {
    const d = new Date(`${iso}T00:00:00`);
    d.setHours(hour, Math.round(between(0, 50)), 0, 0);
    return d;
  };
  const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  let longM = 6000;
  for (let w = 0; w < 26; w++) {
    const monday = new Date(STORY_START); monday.setDate(STORY_START.getDate() + w * 7);
    if (monday >= new Date('2026-11-30T00:00:00')) break;
    const day = (n: number) => { const d = new Date(monday); d.setDate(monday.getDate() + n); return isoDay(d); };
    const quietWeek = w === 19;
    add(at(day(1), 6), 'easy', Math.round(between(3100, 3400)), 1, { route: 'park' });
    if (!quietWeek) add(at(day(3), 6), 'hard', Math.round(between(5020, 5300)), 0.87, { route: 'lake' });
    if (!quietWeek && w % 3 !== 1) add(at(day(4), 18), 'easy', Math.round(between(4000, 6000)), 1.02, { route: w % 2 ? 'ridge' : 'park', stops: 2 });
    if (w !== 20) {
      longM = Math.min(14000, longM + (w % 4 === 3 ? -1200 : 700));
      add(at(day(6), 6), 'long', quietWeek ? 5000 : longM, 1.06, { route: 'canal' });
    }
  }
  add(at('2026-10-18', 7), 'hard', 10060, 0.89, { route: 'city', race: true, name: 'City 10K' });
  add(at('2026-11-12', 6), 'hard', 4950, 0.86, { route: 'lake', name: 'Lake path tempo' });
  add(at('2026-11-17', 18), 'easy', 6100, 1.0, { route: 'ridge', glitchAtM: 2400, name: 'Evening run' });
  add(at('2026-09-09', 6), 'easy', 4300, 0.8, { route: 'park', hidden: true, name: 'Tunnel run' });
  add(at('2026-11-25', 6), 'easy', 6400, 1.0, { route: 'canal', noTrack: true, name: 'Treadmill, entered by hand' });
  add(at('2026-11-30', 6), 'easy', 5200, 1.0, { route: 'park' });
  add(at('2026-12-01', 6), 'long', 9200, 1.04, { route: 'canal', name: 'Tuesday steady' });
  add(at('2026-12-03', 6), 'hard', 5210, 0.866, { route: 'lake', name: 'Lake path 5k', stops: 0 });

  return { runs, edits: { ...EMPTY_EDITS, hidden }, now: shift(STORY_NOW) };
}
