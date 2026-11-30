// Made-up sample data for the prototype. A runner who started in June 2026 and
// improved through the summer heat into November. Deterministic: same seed, same runs.

export const NOW = new Date('2026-12-03T19:30:00');
const STEP_M = 10; // one track point every 10 m: time is stored, distance is implied

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261203);
const between = (a, b) => a + (b - a) * rand();

export const ROUTES = {
  park: { id: 'park', name: 'Park loop' },
  lake: { id: 'lake', name: 'Lake path' },
  ridge: { id: 'ridge', name: 'Ridge road' },
  canal: { id: 'canal', name: 'Canal out and back' },
  city: { id: 'city', name: 'City 10K course' },
};

const MONTH_TEMP = { 5: 34, 6: 33, 7: 31, 8: 29, 9: 24, 10: 18, 11: 14 };

// Pace (s/km) for an easy run on a given day: 7:35 in June down to 6:20 in December.
function easyPace(date) {
  const start = new Date('2026-06-01').getTime();
  const p = Math.min(1, (date.getTime() - start) / (NOW.getTime() - start));
  return 455 - 75 * Math.pow(p, 0.8);
}

// Heat slows you down by about 0.6% per degree of apparent temperature above 15°C.
export function heatFactor(tempC) {
  return tempC == null || tempC <= 15 ? 1 : 1 + 0.006 * (tempC - 15);
}

function makeTrack(distM, pace, { fade = 0, stops = 0, wobble = 0.04, glitchAtM = null }) {
  const n = Math.round(distM / STEP_M);
  const t = new Array(n + 1);
  t[0] = 0;
  const stopAt = new Map();
  for (let s = 0; s < stops; s++) stopAt.set(Math.floor(between(0.15, 0.85) * n), Math.round(between(8, 55)));
  let stopped = 0;
  let drift = 0;
  for (let i = 1; i <= n; i++) {
    const frac = i / n;
    drift += (rand() - 0.5) * 0.004;
    drift *= 0.985;
    let p = pace * (1 + fade * (frac - 0.5) + drift + (rand() - 0.5) * wobble);
    if (glitchAtM != null && i * STEP_M > glitchAtM && i * STEP_M <= glitchAtM + 1000) p *= 0.62;
    t[i] = t[i - 1] + p / (1000 / STEP_M);
    if (stopAt.has(i)) { t[i] += stopAt.get(i); stopped += stopAt.get(i); }
  }
  return { t: t.map(x => Math.round(x * 10) / 10), stopped };
}

function addRun(list, date, kind, distM, paceMul, extra = {}) {
  const tempBase = MONTH_TEMP[date.getMonth()] ?? 20;
  const temp = extra.noWeather ? null : Math.round(tempBase + between(-3, 3));
  const pace = easyPace(date) * paceMul * heatFactor(temp) / heatFactor(18);
  const { t, stopped } = makeTrack(distM, pace, {
    fade: kind === 'long' ? 0.05 : kind === 'hard' ? -0.02 : 0.01,
    stops: extra.stops ?? (kind === 'easy' ? Math.round(between(0, 2)) : 0),
    glitchAtM: extra.glitchAtM ?? null,
  });
  list.push({
    id: `r${list.length + 1}`,
    date: new Date(date),
    name: extra.name ?? defaultName(date, kind),
    kind, route: extra.route ?? 'park',
    distM, elapsed: t[t.length - 1], moving: t[t.length - 1] - stopped,
    tempC: temp, race: !!extra.race, hidden: !!extra.hidden, source: extra.source ?? 'gpx',
    track: t,
  });
}

function defaultName(date, kind) {
  const h = date.getHours();
  const part = h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening';
  return kind === 'long' ? `${part} long run` : `${part} run`;
}

function at(dateStr, hour) { const d = new Date(dateStr + 'T00:00:00'); d.setHours(hour, Math.round(between(0, 50)), 0, 0); return d; }

function buildRuns() {
  const runs = [];
  const monday = new Date('2026-06-01T00:00:00');
  let longM = 6000;
  for (let w = 0; w < 26; w++) {
    const wk = new Date(monday); wk.setDate(monday.getDate() + w * 7);
    const day = (n) => { const d = new Date(wk); d.setDate(wk.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    if (wk >= new Date('2026-11-30')) break;
    const flu = w === 19; // mid October, one quiet week
    addRun(runs, at(day(1), 6), 'easy', Math.round(between(3100, 3400)), 1, { route: 'park' });
    if (!flu) addRun(runs, at(day(3), 6), 'hard', Math.round(between(5020, 5300)), 0.87, { route: 'lake' });
    if (!flu && w % 3 !== 1) addRun(runs, at(day(4), 18), 'easy', Math.round(between(4000, 6000)), 1.02, { route: w % 2 ? 'ridge' : 'park', stops: 2 });
    if (w !== 20) {
      longM = Math.min(14000, longM + (w % 4 === 3 ? -1200 : 700));
      addRun(runs, at(day(6), 6), 'long', flu ? 5000 : longM, 1.06, { route: 'canal' });
    }
  }
  // The City 10K, marked as a race
  addRun(runs, at('2026-10-18', 7), 'hard', 10060, 0.89, { route: 'city', race: true, name: 'City 10K' });
  // A GPS near-miss: logged 4.95 km for a real 5k
  addRun(runs, at('2026-11-12', 6), 'hard', 4950, 0.86, { route: 'lake', name: 'Lake path tempo' });
  // A run with a GPS spike: a 1 km stretch that looks impossibly fast
  addRun(runs, at('2026-11-17', 18), 'easy', 6100, 1.0, { route: 'ridge', glitchAtM: 2400, name: 'Evening run' });
  // Hidden earlier for bad GPS
  addRun(runs, at('2026-09-09', 6), 'easy', 4300, 0.8, { route: 'park', hidden: true, name: 'Tunnel run' });
  // Watch file still waiting for FIT support (whole-run figures only)
  addRun(runs, at('2026-11-25', 6), 'easy', 6400, 1.0, { route: 'canal', source: 'fit', name: 'Morning run (watch)' });
  // This week: Mon, Tue, Thu today with a new 5k best
  addRun(runs, at('2026-11-30', 6), 'easy', 5200, 1.0, { route: 'park' });
  addRun(runs, at('2026-12-01', 6), 'long', 9200, 1.04, { route: 'canal', name: 'Tuesday steady' });
  addRun(runs, at('2026-12-03', 6), 'hard', 5210, 0.866, { route: 'lake', name: 'Lake path 5k', stops: 0 });
  runs.sort((a, b) => a.date - b.date);
  runs.forEach((r, i) => { r.id = `r${i + 1}`; });
  return runs;
}

export const RUNS = buildRuns();
export const STEP = STEP_M;
