// Motion helpers. Every one checks reduced motion and degrades to an instant change.
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'off';

// ---------- pace lights ----------
export const leds = (n = 14, cls = '') => `<span class="leds ${cls}" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span>`;

export function setLedProgress(el, frac) {
  const dots = el.querySelectorAll('i');
  const on = Math.round(frac * dots.length);
  dots.forEach((d, i) => d.classList.toggle('on', i < on));
}

// Lights placed along the curve of a track bend.
export function trackCurve(n = 26) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = Math.PI * (1 - i / (n - 1));
    return [160 + Math.cos(a) * 140, 150 - Math.sin(a) * 110];
  });
  return `<svg class="track-curve" viewBox="0 0 320 160" aria-hidden="true">
    <path d="M20 150 A140 110 0 0 1 300 150" fill="none" stroke="var(--line)" stroke-width="1.5"/>
    <path d="M42 150 A118 88 0 0 1 278 150" fill="none" stroke="var(--line)" stroke-width="1" stroke-dasharray="3 6"/>
    ${pts.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" style="--i:${i}"/>`).join('')}
  </svg>`;
}

// ---------- runner: a pictogram figure driven by a run-cycle table ----------
function limbs(phase) {
  const s = Math.sin(phase * Math.PI * 2), c = Math.cos(phase * Math.PI * 2);
  const hip = [60, 62 + Math.abs(c) * -3], shoulder = [66, 34 + Math.abs(c) * -3];
  const leg = (sgn) => {
    const thigh = 0.55 * sgn * s;                  // forward swing
    const knee = [hip[0] + Math.sin(thigh) * 24, hip[1] + Math.cos(thigh) * 24];
    const bend = 0.25 + Math.max(0, -sgn * c) * 1.5; // tuck on recovery
    const shin = thigh - bend;
    return [knee, [knee[0] + Math.sin(shin) * 24, knee[1] + Math.cos(shin) * 24]];
  };
  const arm = (sgn) => {
    const up = -0.7 * sgn * s;
    const elbow = [shoulder[0] + Math.sin(up) * 18, shoulder[1] + Math.cos(up) * 18];
    const fore = up + 1.5; // elbow bent forward about 90 degrees
    return [elbow, [elbow[0] + Math.sin(fore) * 16, elbow[1] + Math.cos(fore) * 16]];
  };
  return { hip, shoulder, l1: leg(1), l2: leg(-1), a1: arm(1), a2: arm(-1) };
}

export function runnerSVG(phase, cls = 'runner') {
  const f = limbs(phase);
  const L = (a, b) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}"/>`;
  return `<svg class="${cls}" viewBox="0 0 120 120" aria-hidden="true">
    ${L(f.shoulder, f.a2[0])}${L(f.a2[0], f.a2[1])}${L(f.hip, f.l2[0])}${L(f.l2[0], f.l2[1])}
    ${L(f.shoulder, f.hip)}
    ${L(f.hip, f.l1[0])}${L(f.l1[0], f.l1[1])}${L(f.shoulder, f.a1[0])}${L(f.a1[0], f.a1[1])}
    <circle cx="${f.shoulder[0] + 5}" cy="${f.shoulder[1] - 14}" r="9"/>
  </svg>`;
}

// Animates a runner in `host`; speed follows getSpeed() (0..1). Returns a stop function.
export function runRunner(host, framesHost, getSpeed = () => 0.5) {
  let phase = 0, raf = 0, last = performance.now();
  const frames = framesHost ? [...framesHost.children] : [];
  const tick = (t) => {
    const dt = (t - last) / 1000; last = t;
    phase = (phase + dt * (0.7 + getSpeed() * 1.4)) % 1;
    host.innerHTML = runnerSVG(phase);
    frames.forEach((f, i) => f.classList.toggle('on', Math.floor(phase * 8) === i));
    raf = requestAnimationFrame(tick);
  };
  if (reduced()) { host.innerHTML = runnerSVG(0.2); return () => {}; }
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

export const contactSheet = () => Array.from({ length: 8 }, (_, i) => runnerSVG(i / 8, '')).join('');

// ---------- race-clock numbers ----------
export function roll(el) {
  const text = el.textContent;
  if (reduced()) return;
  el.innerHTML = '';
  el.classList.add('roll');
  [...text].forEach((ch, i) => {
    const wrap = document.createElement('span'); wrap.className = 'd';
    if (!/\d/.test(ch)) { wrap.textContent = ch; el.append(wrap); return; }
    const col = document.createElement('span');
    const target = +ch;
    col.innerHTML = Array.from({ length: 10 + target + 1 }, (_, k) => `<b>${k % 10}</b>`).join('');
    col.style.transitionDelay = `${i * 45}ms`;
    wrap.append(col); el.append(wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => { col.style.transform = `translateY(-${(10 + target) }em)`; }));
  });
  el.setAttribute('aria-label', text);
}

// ---------- photo finish on a new best ----------
export function photoFinish(el) {
  if (!el || reduced()) return;
  el.classList.remove('run'); void el.offsetWidth; el.classList.add('run');
}

// ---------- green edge glow and magnetic buttons ----------
export function wireGlow(root) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  root.querySelectorAll('.glow').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`); el.style.setProperty('--o', 1);
    });
    el.addEventListener('pointerleave', () => el.style.setProperty('--o', 0));
  });
  root.querySelectorAll('.magnetic').forEach(el => {
    el.addEventListener('pointermove', e => {
      if (reduced()) return;
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      el.style.transform = `translate(${dx * 6}px, ${dy * 5}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

// ---------- lane-change indicator (tabs, segmented controls) ----------
export function moveIndicator(ind, target, { lane = false } = {}) {
  if (!ind || !target) return;
  const parent = ind.parentElement.getBoundingClientRect(), r = target.getBoundingClientRect();
  const left = r.left - parent.left + ind.parentElement.scrollLeft, width = r.width;
  const from = { left: ind.style.left, width: ind.style.width };
  ind.style.left = `${left}px`; ind.style.width = `${width}px`;
  if (reduced() || !from.left) return;
  const kf = lane
    ? [{ left: from.left, width: from.width, transform: 'translateY(0)' }, { transform: 'translateY(-5px) skewX(-12deg)', offset: 0.45 }, { left: `${left}px`, width: `${width}px`, transform: 'translateY(0)' }]
    : [{ left: from.left, width: from.width }, { left: `${left}px`, width: `${width}px` }];
  ind.animate(kf, { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
}

// ---------- view transitions ----------
export function transition(update) {
  if (!document.startViewTransition || reduced()) { update(); return; }
  document.startViewTransition(update);
}
