// Small hand-written SVG charts. Each returns markup; interactive ones also export an attach().
import { fmtTime, fmtDate, fmtGap, fmtPace, state } from './core.js';
import { reduced } from './motion.js';

let W = 640;
export function chartWidth(px) { W = Math.max(300, Math.round(px)); }
const scale = (d0, d1, r0, r1) => v => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);

// ---------- progression: dots for attempts, step line for best-so-far ----------
export function progressionChart(points, { h = 240 } = {}) {
  if (!points.length) return '';
  const pad = { l: 46, r: 12, t: 14, b: 26 };
  const xs = points.map(p => +p.date), ys = points.map(p => p.time);
  const yMin = Math.min(...ys), yMax = Math.max(...ys);
  const x = scale(Math.min(...xs), Math.max(...xs), pad.l, W - pad.r);
  const y = scale(yMin - (yMax - yMin) * 0.06, yMax + (yMax - yMin) * 0.06, pad.t, h - pad.b); // faster (smaller) at top
  let d = '';
  points.forEach((p, i) => {
    const px = x(+p.date), py = y(p.bestSoFar);
    d += i ? ` H${px.toFixed(1)} V${py.toFixed(1)}` : `M${px.toFixed(1)} ${py.toFixed(1)}`;
  });
  const ticks = [yMin, (yMin + yMax) / 2, yMax];
  const months = [...new Set(points.map(p => `${p.date.getFullYear()}-${p.date.getMonth()}`))].map(k => { const [yy, mm] = k.split('-').map(Number); return new Date(yy, mm, 1); }).filter(m => +m >= Math.min(...xs));
  return `<div class="chart-wrap"><svg class="chart prog" viewBox="0 0 ${W} ${h}" role="img" aria-label="Times over time, faster is higher">
    ${ticks.map(t => `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}"/><text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end">${fmtTime(t)}</text>`).join('')}
    ${months.map(m => `<text x="${x(+m)}" y="${h - 6}" text-anchor="start">${fmtDate(m, { month: 'short' })}</text>`).join('')}
    <path class="step draw" d="${d}"/>
    ${points.map((p, i) => `<circle class="dot drop ${i % 2 ? 'r' : 'l'} ${p.isBest ? 'best' : ''}" style="--i:${i}" cx="${x(+p.date).toFixed(1)}" cy="${y(p.time).toFixed(1)}" r="${p.isBest ? 5.5 : 4}" data-i="${i}"/>`).join('')}
    <line class="xhair" y1="${pad.t}" y2="${h - pad.b}"/>
  </svg><div class="chart-tip" role="status"></div></div>`;
}

export function attachProgression(root, points, onPick) {
  const svg = root.querySelector('svg.prog'); if (!svg) return;
  drawIn(svg.querySelector('.step'), 1400);
  const dots = [...svg.querySelectorAll('circle.dot')];
  const tip = root.querySelector('.chart-tip'), xh = svg.querySelector('.xhair');
  const pick = (clientX) => {
    const r = svg.getBoundingClientRect();
    const vx = ((clientX - r.left) / r.width) * W;
    let best = 0, bd = Infinity;
    dots.forEach((c, i) => { const dd = Math.abs(+c.getAttribute('cx') - vx); if (dd < bd) { bd = dd; best = i; } });
    const c = dots[best], p = points[best];
    xh.setAttribute('x1', c.getAttribute('cx')); xh.setAttribute('x2', c.getAttribute('cx')); xh.style.opacity = 0.35;
    tip.style.left = `${(+c.getAttribute('cx') / W) * 100}%`; tip.style.top = `${(+c.getAttribute('cy') / +svg.viewBox.baseVal.height) * 100}%`;
    tip.innerHTML = `${fmtTime(p.time)} <span style="opacity:.7">· ${fmtDate(p.date)}${p.isBest ? ' · new best' : ''}</span>`;
    tip.dataset.show = '';
    return p;
  };
  svg.addEventListener('pointermove', e => pick(e.clientX));
  svg.addEventListener('pointerleave', () => { delete tip.dataset.show; xh.style.opacity = 0; });
  svg.addEventListener('click', e => { const p = pick(e.clientX); onPick?.(p.run); });
}

// ---------- sparkline (best-so-far) ----------
export function spark(points) {
  if (points.length < 2) return '<svg class="board-spark" viewBox="0 0 96 40" aria-hidden="true"></svg>';
  const xs = points.map(p => +p.date), ys = points.map(p => p.bestSoFar);
  const x = scale(Math.min(...xs), Math.max(...xs), 2, 94), y = scale(Math.min(...ys), Math.max(...ys), 6, 34);
  let d = '';
  points.forEach((p, i) => { d += i ? ` H${x(+p.date).toFixed(1)} V${y(p.bestSoFar).toFixed(1)}` : `M${x(+p.date).toFixed(1)} ${y(p.bestSoFar).toFixed(1)}`; });
  const last = points[points.length - 1];
  return `<svg class="board-spark" viewBox="0 0 96 40" aria-hidden="true"><path class="draw" d="${d}" fill="none" stroke="var(--you)" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${x(+last.date)}" cy="${y(last.bestSoFar)}" r="3.5" fill="var(--you)"/></svg>`;
}

// ---------- gap chart for compare ----------
export function gapChart(cmp, { h = 220 } = {}) {
  const pad = { l: 44, r: 12, t: 14, b: 26 };
  const g = cmp.gap, n = g.length - 1;
  const lim = Math.max(10, ...g.map(Math.abs)) * 1.15;
  const x = scale(0, n, pad.l, W - pad.r), y = scale(lim, -lim, pad.t, h - pad.b);
  const step = Math.max(1, Math.floor(n / 300));
  let d = '';
  for (let i = 0; i <= n; i += step) d += (i ? ' L' : 'M') + x(i).toFixed(1) + ' ' + y(g[i]).toFixed(1);
  d += ` L${x(n).toFixed(1)} ${y(g[n]).toFixed(1)}`;
  const area = `${d} L${x(n).toFixed(1)} ${y(0)} L${x(0)} ${y(0)} Z`;
  const kms = Array.from({ length: Math.floor(cmp.lenM / 1000) }, (_, k) => k + 1);
  return `<div class="chart-wrap"><svg class="chart gap" viewBox="0 0 ${W} ${h}" role="img" aria-label="Seconds ahead or behind along the run">
    <clipPath id="above"><rect x="0" y="0" width="${W}" height="${y(0)}"/></clipPath>
    <clipPath id="below"><rect x="0" y="${y(0)}" width="${W}" height="${h}"/></clipPath>
    <path d="${area}" fill="var(--you-soft)" clip-path="url(#above)"/>
    <path d="${area}" fill="color-mix(in oklab, var(--behind) 18%, transparent)" clip-path="url(#below)"/>
    ${kms.map(k => `<line class="grid" x1="${x(k * 100)}" x2="${x(k * 100)}" y1="${pad.t}" y2="${h - pad.b}"/><text x="${x(k * 100)}" y="${h - 6}" text-anchor="middle">${k} km</text>`).join('')}
    <line class="zero" x1="${pad.l}" x2="${W - pad.r}" y1="${y(0)}" y2="${y(0)}"/>
    <text x="${pad.l - 8}" y="${y(lim * 0.7) + 4}" text-anchor="end">ahead</text>
    <text x="${pad.l - 8}" y="${y(-lim * 0.7) + 4}" text-anchor="end">behind</text>
    <path class="gap-line" d="${d}"/>
    <line class="xhair" y1="${pad.t}" y2="${h - pad.b}"/>
  </svg><div class="chart-tip" role="status"></div></div>`;
}

// Draws the gap line at the pace of run A: a fast km draws faster.
export function attachGap(root, cmp, runA, onScrub) {
  const svg = root.querySelector('svg.gap'); if (!svg) return;
  const path = svg.querySelector('.gap-line');
  const L = path.getTotalLength();
  if (!reduced()) {
    const n = cmp.gap.length - 1, tA = runA.track, total = tA[n] - tA[0];
    const frames = [];
    for (let k = 0; k <= 10; k++) { const i = Math.round((n * k) / 10); frames.push({ strokeDashoffset: L * (1 - k / 10), offset: (tA[i] - tA[0]) / total }); }
    path.style.strokeDasharray = L;
    path.animate(frames, { duration: 1800, easing: 'linear', fill: 'both' });
  }
  const tip = root.querySelector('.chart-tip'), xh = svg.querySelector('.xhair');
  const n = cmp.gap.length - 1;
  const move = (clientX) => {
    const r = svg.getBoundingClientRect();
    const vx = Math.min(W - 12, Math.max(44, ((clientX - r.left) / r.width) * W));
    const i = Math.round(((vx - 44) / (W - 56)) * n);
    const g = cmp.gap[i];
    xh.setAttribute('x1', vx); xh.setAttribute('x2', vx); xh.style.opacity = 0.4;
    tip.style.left = `${(vx / W) * 100}%`; tip.style.top = '8%';
    tip.textContent = `${(i * 10 / 1000).toFixed(2)} km · ${Math.abs(Math.round(g))}s ${g >= 0 ? 'ahead' : 'behind'}`;
    tip.dataset.show = '';
    onScrub?.(i / n, g);
  };
  svg.addEventListener('pointermove', e => move(e.clientX));
  svg.addEventListener('pointerdown', e => move(e.clientX));
  svg.addEventListener('pointerleave', () => { delete tip.dataset.show; xh.style.opacity = 0; });
}

// ---------- pace over distance (run detail) ----------
export function paceChart(run, sp, { h = 200 } = {}) {
  const pad = { l: 52, r: 10, t: 12, b: 24 };
  const per = 25; // smooth over 250 m
  const t = run.track, pts = [];
  for (let i = per; i < t.length; i += 5) pts.push({ m: i * 10, pace: (t[i] - t[i - per]) * (1000 / (per * 10)) });
  if (!pts.length) return '';
  const ps = pts.map(p => p.pace).sort((a, b) => a - b);
  const lo = ps[Math.floor(ps.length * 0.03)] * 0.96, hi = ps[Math.floor(ps.length * 0.97)] * 1.04;
  const x = scale(0, run.distM, pad.l, W - pad.r), y = scale(lo, hi, pad.t, h - pad.b);
  const clamp = v => Math.min(h - pad.b, Math.max(pad.t, v));
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.m).toFixed(1)} ${clamp(y(p.pace)).toFixed(1)}`).join(' ');
  return `<svg class="chart pace-chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="Pace over the run, faster is higher">
    ${sp.map(s => { const x0 = x((s.km - 1) * 1000), x1 = x((s.km - 1) * 1000 + s.lenM); const pace = s.time / (s.lenM / 1000); const yy = clamp(y(pace)); return `<rect class="bar-km" x="${x0 + 2}" width="${Math.max(0, x1 - x0 - 4)}" y="${yy}" height="${h - pad.b - yy}" rx="4"/><text x="${(x0 + x1) / 2}" y="${h - 6}" text-anchor="middle">${s.km}</text>`; }).join('')}
    ${[lo, (lo + hi) / 2, hi].map(v => `<text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end">${fmtPace(v).split('/')[0]}</text>`).join('')}
    <path class="pace-line draw" d="${d}"/>
  </svg>`;
}

// ---------- training load ----------
export function loadChart(series, { h = 200 } = {}) {
  const pad = { l: 12, r: 12, t: 12, b: 24 };
  const max = Math.max(...series.map(s => Math.max(s.fit, s.fat))) * 1.1;
  const x = scale(0, series.length - 1, pad.l, W - pad.r), y = scale(0, max, h - pad.b, pad.t);
  const line = k => series.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(s[k]).toFixed(1)}`).join(' ');
  const months = series.filter(s => s.date.getDate() === 1);
  return `<svg class="chart load" viewBox="0 0 ${W} ${h}" role="img" aria-label="Fitness and fatigue over 12 weeks">
    ${months.map(s => { const i = series.indexOf(s); return `<line class="grid" x1="${x(i)}" x2="${x(i)}" y1="${pad.t}" y2="${h - pad.b}"/><text x="${x(i) + 4}" y="${h - 6}">${fmtDate(s.date, { month: 'short' })}</text>`; }).join('')}
    <path class="fat" d="${line('fat')}"/><path class="fit draw" d="${line('fit')}"/>
  </svg>`;
}

// ---------- helpers ----------
export function drawIn(path, ms = 1200) {
  if (!path || reduced()) return;
  const L = path.getTotalLength();
  path.style.strokeDasharray = L; path.style.strokeDashoffset = L; path.style.setProperty('--draw-ms', `${ms}ms`);
  requestAnimationFrame(() => requestAnimationFrame(() => { path.style.strokeDashoffset = 0; }));
}

export { fmtGap };
