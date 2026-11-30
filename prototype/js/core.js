// Pure calculations over the run list. No DOM in here.
import { RUNS, NOW, STEP, ROUTES, heatFactor } from './data.js';

export const DISTANCES = [
  { key: '1k', label: '1k', m: 1000, onlyRange: [1000, 1200], near: [950, 999] },
  { key: '5k', label: '5k', m: 5000, onlyRange: [5000, 5500], near: [4900, 4999] },
  { key: '10k', label: '10k', m: 10000, onlyRange: [10000, 10800], near: [9900, 9999] },
  { key: 'half', label: 'Half', m: 21097, onlyRange: [21097, 22000], near: [20900, 21096] },
];

export const state = {
  units: 'km',
  hidden: new Set(RUNS.filter(r => r.hidden).map(r => r.id)),
  races: new Set(RUNS.filter(r => r.race).map(r => r.id)),
  confirmed: new Set(),
  shownDistances: new Set(['1k', '5k', '10k', 'half']),
};

// ---------- efforts ----------
const effortCache = new Map();
export function bestWindow(run, m) {
  const key = run.id + ':' + m;
  if (effortCache.has(key)) return effortCache.get(key);
  const n = Math.round(m / STEP);
  const t = run.track;
  let best = null;
  if (run.source !== 'fit' && t.length > n) {
    for (let i = 0; i + n < t.length; i++) {
      const d = t[i + n] - t[i];
      if (!best || d < best.time) best = { time: d, startM: i * STEP };
    }
  }
  effortCache.set(key, best);
  return best;
}

export function splits(run) {
  if (run.source === 'fit') return [];
  const per = 1000 / STEP;
  const out = [];
  for (let k = 0; k * per < run.track.length - 1; k++) {
    const a = k * per, b = Math.min((k + 1) * per, run.track.length - 1);
    const lenM = (b - a) * STEP;
    out.push({ km: k + 1, time: run.track[b] - run.track[a], lenM });
  }
  return out;
}

// A 1 km split more than 25% faster than the run's own moving pace.
// A 1 km stretch more than 25% faster than the run's own moving pace.
export function gpsSuspect(run) {
  if (state.confirmed.has(run.id) || run.source === 'fit') return false;
  const movingPace = run.moving / (run.distM / 1000);
  const w = bestWindow(run, 1000);
  return !!w && w.time < movingPace * 0.75;
}

// ---------- filters ----------
export const defaultFilters = () => ({ period: 'all', from: null, to: null, only: false, route: null, hot: false, type: 'all', showHidden: false });

export function periodStart(f) {
  const d = new Date(NOW);
  if (f.period === '4w') d.setDate(d.getDate() - 28);
  else if (f.period === '3m') d.setMonth(d.getMonth() - 3);
  else if (f.period === 'year') return new Date(NOW.getFullYear(), 0, 1);
  else if (f.period === 'custom') return f.from ? new Date(f.from + '-01T00:00:00') : new Date(0);
  else return new Date(0);
  return d;
}

export function applyFilters(runs, f, dist) {
  const start = periodStart(f);
  const end = f.period === 'custom' && f.to ? (() => { const d = new Date(f.to + '-01T00:00:00'); d.setMonth(d.getMonth() + 1); return d; })() : new Date(NOW.getTime() + 1);
  const median = longThreshold();
  return runs.filter(r => {
    if (r.date < start || r.date > end) return false;
    if (!f.showHidden && state.hidden.has(r.id)) return false;
    if (f.hot && r.tempC != null && r.tempC >= 28) return false;
    if (f.route && r.route !== f.route) return false;
    if (f.type === 'race' && !state.races.has(r.id)) return false;
    if (f.type === 'long' && r.distM < median) return false;
    if (f.only && dist && !(r.distM >= dist.onlyRange[0] && r.distM <= dist.onlyRange[1]) && !isNear(r, dist)) return false;
    return true;
  });
}

function longThreshold() {
  const from = new Date(NOW); from.setDate(from.getDate() - 56);
  const d = RUNS.filter(r => r.date >= from).map(r => r.distM).sort((a, b) => a - b);
  return d.length >= 8 ? d[Math.floor(d.length / 2)] * 1.5 : Infinity;
}

export function isNear(run, dist) { return run.distM >= dist.near[0] && run.distM <= dist.near[1]; }

// Ranked list for one distance. Near-misses carry an estimated time and never rank.
export function ranked(dist, f, { heat = false } = {}) {
  const rows = [];
  for (const r of applyFilters(RUNS, f, dist)) {
    const w = bestWindow(r, dist.m);
    if (w) {
      const time = heat ? w.time / heatFactor(r.tempC) : w.time;
      rows.push({ run: r, time, raw: w.time, startM: w.startM, near: false, suspect: gpsSuspect(r) });
    } else if (isNear(r, dist)) {
      rows.push({ run: r, time: r.elapsed * (dist.m / r.distM), near: true });
    }
  }
  const real = rows.filter(x => !x.near && !x.suspect).sort((a, b) => a.time - b.time);
  real.forEach((x, i) => { x.rank = i + 1; });
  const best = real[0]?.time ?? null;
  rows.forEach(x => { x.gap = best != null ? x.time - best : null; });
  return { rows: [...real, ...rows.filter(x => x.near || x.suspect)], best, count: real.length };
}

// Best-so-far over time: every attempt plus the step line.
export function progression(dist, f) {
  const pts = applyFilters(RUNS, f, dist)
    .map(r => ({ run: r, w: bestWindow(r, dist.m) }))
    .filter(x => x.w && !gpsSuspect(x.run))
    .sort((a, b) => a.run.date - b.run.date);
  let best = Infinity;
  return pts.map(p => { const isBest = p.w.time < best; best = Math.min(best, p.w.time); return { date: p.run.date, time: p.w.time, bestSoFar: best, isBest, run: p.run }; });
}

export function bestFor(dist, before = NOW) {
  const p = progression(dist, defaultFilters()).filter(x => x.date <= before);
  return p.length ? p[p.length - 1].bestSoFar : null;
}

export function bestSummary(dist) {
  const p = progression(dist, defaultFilters());
  if (!p.length) return null;
  const bests = p.filter(x => x.isBest);
  const cur = bests[bests.length - 1];
  const prev = bests[bests.length - 2];
  return { time: cur.time, date: cur.date, run: cur.run, change: prev ? cur.time - prev.time : null, points: p, attempts: p.length };
}

// Best in the last 3 months against the 3 months before.
export function periodCompare(dist) {
  const a = new Date(NOW); a.setMonth(a.getMonth() - 3);
  const b = new Date(NOW); b.setMonth(b.getMonth() - 6);
  const p = progression(dist, defaultFilters());
  const min = arr => arr.length ? Math.min(...arr.map(x => x.time)) : null;
  return { recent: min(p.filter(x => x.date >= a)), before: min(p.filter(x => x.date >= b && x.date < a)) };
}

// ---------- latest run in context ----------
// Same route first; otherwise the last run within 10% of the distance.
export function similarTo(run) {
  const earlier = RUNS.filter(r => r.id !== run.id && r.date < run.date && !state.hidden.has(r.id));
  return earlier.filter(r => r.route === run.route).pop()
    ?? earlier.filter(r => Math.abs(r.distM - run.distM) / run.distM <= 0.1).pop() ?? null;
}

export function latestContext() {
  const run = RUNS.filter(r => !state.hidden.has(r.id)).at(-1);
  const prev = similarTo(run);
  const pace = r => r.elapsed / (r.distM / 1000);
  const inside = DISTANCES.filter(d => d.m <= run.distM).map(d => {
    const list = ranked(d, defaultFilters());
    const row = list.rows.find(x => x.run.id === run.id && !x.near);
    const before = bestFor(d, new Date(run.date.getTime() - 1));
    return row ? { dist: d, rank: row.rank, of: list.count, time: row.time, newBest: before == null || row.time < before, beat: before != null ? before - row.time : null } : null;
  }).filter(Boolean);
  return { run, prev, paceDiff: prev ? (pace(prev) - pace(run)) * (run.distM / 1000) : null, inside };
}

// ---------- weeks ----------
function weekStart(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }

export function weeks(n = 12) {
  const cur = weekStart(NOW);
  return Array.from({ length: n }, (_, i) => {
    const s = new Date(cur); s.setDate(cur.getDate() - (n - 1 - i) * 7);
    const e = new Date(s); e.setDate(s.getDate() + 7);
    const km = RUNS.filter(r => r.date >= s && r.date < e && !state.hidden.has(r.id)).reduce((a, r) => a + r.distM, 0) / 1000;
    return { start: s, km, current: i === n - 1 };
  });
}

export function thisWeek() {
  const ws = weekStart(NOW);
  const dayIdx = (NOW.getDay() + 6) % 7; // Monday 0
  const km = sumKm(ws, NOW);
  const usual = [1, 2, 3, 4].map(k => { const s = new Date(ws); s.setDate(ws.getDate() - 7 * k); const e = new Date(s); e.setDate(s.getDate() + dayIdx + 1); return sumKm(s, e); });
  const usualKm = usual.reduce((a, b) => a + b, 0) / 4;
  const fullWeeks = weeks(5).slice(0, 4).map(w => w.km);
  const avgFull = fullWeeks.reduce((a, b) => a + b, 0) / 4;
  return { km, usualKm, dayIdx, avgFull, ahead: usualKm ? km / usualKm : 0 };
}

function sumKm(s, e) { return RUNS.filter(r => r.date >= s && r.date < e && !state.hidden.has(r.id)).reduce((a, r) => a + r.distM, 0) / 1000; }

// ---------- compare ----------
export function compare(a, b, { m = null, aStart = 0, bStart = 0 } = {}) {
  const len = m ?? Math.min(a.distM, b.distM);
  const n = Math.floor(len / STEP);
  const ia = aStart / STEP, ib = bStart / STEP;
  const gap = [];
  for (let i = 0; i <= n; i++) gap.push((b.track[ib + i] - b.track[ib]) - (a.track[ia + i] - a.track[ia]));
  const kmRows = [];
  for (let k = 0; k * 100 < n; k++) {
    const s = k * 100, e = Math.min(n, (k + 1) * 100);
    const ta = a.track[ia + e] - a.track[ia + s], tb = b.track[ib + e] - b.track[ib + s];
    kmRows.push({ km: k + 1, a: ta, b: tb, diff: tb - ta, partial: e - s < 100 ? (e - s) * STEP : null });
  }
  const best = kmRows.reduce((x, y) => (y.diff > x.diff ? y : x), kmRows[0]);
  return { lenM: n * STEP, gap, kmRows, total: gap[gap.length - 1], biggest: best };
}

// ---------- training load and predictions (estimates, no heart rate) ----------
export function trainingLoad(days = 84) {
  const thr = (bestFor(DISTANCES[1]) ?? 1800) / 5 * 1.04; // threshold pace ~ 5k pace + 4%
  const out = [];
  let fit = 0, fat = 0;
  const start = new Date(NOW); start.setDate(start.getDate() - days - 42);
  for (let d = new Date(start); d <= NOW; d.setDate(d.getDate() + 1)) {
    const dayRuns = RUNS.filter(r => r.date.toDateString() === d.toDateString() && !state.hidden.has(r.id));
    const load = dayRuns.reduce((a, r) => { const p = r.moving / (r.distM / 1000); const IF = thr / p; return a + (r.moving / 3600) * IF * IF * 100; }, 0);
    fit += (load - fit) / 42; fat += (load - fat) / 7;
    if (d >= new Date(NOW.getTime() - days * 864e5)) out.push({ date: new Date(d), fit, fat, load });
  }
  return out;
}

export function predict() {
  const from = new Date(NOW); from.setDate(from.getDate() - 56);
  const p = progression(DISTANCES[1], defaultFilters()).filter(x => x.date >= from);
  if (!p.length) return null;
  const base = p.reduce((x, y) => (y.time < x.time ? y : x));
  const riegel = m => base.time * Math.pow(m / 5000, 1.06);
  return { base, tenK: riegel(10000), half: riegel(21097) };
}

// ---------- formatting ----------
export function fmtTime(s, { tenths = false } = {}) {
  if (s == null || !isFinite(s)) return '-';
  s = Math.round(s * (tenths ? 10 : 1)) / (tenths ? 10 : 1);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}
export function fmtGap(s) {
  if (s == null) return '';
  const a = Math.abs(Math.round(s));
  const txt = a >= 60 ? fmtTime(a) : `${a}s`;
  return Math.round(s) === 0 ? 'level' : (s > 0 ? '+' : '-') + txt;
}
export function fmtDist(m, dp = 1) {
  return state.units === 'mi' ? `${(m / 1609.34).toFixed(dp)} mi` : `${(m / 1000).toFixed(dp)} km`;
}
export function fmtPace(secPerKm) {
  const v = state.units === 'mi' ? secPerKm * 1.60934 : secPerKm;
  return `${fmtTime(v)}/${state.units === 'mi' ? 'mi' : 'km'}`;
}
export const paceOf = r => r.elapsed / (r.distM / 1000);
export function fmtDate(d, opts = { day: 'numeric', month: 'short' }) { return d.toLocaleDateString('en-GB', opts); }
export function fmtDay(d) { return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
export function ago(d) {
  const days = Math.round((NOW - d) / 864e5);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 14 ? `${days} days ago` : days < 60 ? `${Math.round(days / 7)} weeks ago` : `${Math.round(days / 30)} months ago`;
}

export { RUNS, NOW, ROUTES, heatFactor };
