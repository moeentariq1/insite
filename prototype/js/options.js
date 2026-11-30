// Renders the same four screens in the chosen look so the three options can be judged side by side.
import { latestContext } from './core.js';
import { renderHome } from './views-home.js';
import { renderDistance } from './views-dist.js';
import { renderCompare } from './views-compare.js';
import { trackCurve, leds, runRunner, contactSheet, setLedProgress, wireGlow } from './motion.js';

const PITCH = {
  pace: '<b>A. Pace Light.</b> A night track lit by the green LED pacing lights used in world-record races. Green is you and your best, blue is the run you are chasing. Glows, light sweeps, stadium-sign numbers.',
  bib: '<b>B. Race Bib.</b> Bold black on white like a race number, with signal yellow and pin holes. Poster type, hard edges, no glow. Loud and graphic.',
  violet: '<b>C. Violet Track.</b> The purple of the Paris 2024 Olympic track, white lane lines and lime. Rounded, friendly, fresh, with a French display face.',
};

let stopRunner = () => {};
const noop = () => {};

function renderAll(replay = true) {
  const dir = document.body.dataset.direction, theme = document.body.dataset.theme;
  document.querySelector('[data-pitch]').innerHTML = PITCH[dir];
  document.querySelectorAll('.app').forEach(app => { app.dataset.direction = dir; app.dataset.theme = theme; });
  const L = latestContext();
  const main = s => document.querySelector(`[data-screen="${s}"] [data-main]`);
  renderHome(main('home'), { replay });
  renderDistance(main('dist'), '5k', noop);
  renderCompare(main('compare'), L.run.id, 'best-5k', new URLSearchParams(), noop);
  if (L.prev) renderCompare(main('compare'), L.run.id, L.prev.id, new URLSearchParams(), noop);
  renderLoading(main('loading'));
  wireGlow(document);
}

function renderLoading(el) {
  stopRunner();
  el.innerHTML = `<div class="load-stack view-in">
    <section class="panel load-card"><h2>Opening</h2>${trackCurve()}<p>Pace lights run the bend while the app opens.</p></section>
    <section class="panel load-card"><h2>Importing your runs</h2>
      <div class="runner-wrap"><div data-runner></div><div class="frames" data-frames>${contactSheet()}</div></div>
      ${leds(20, 'progress')}<p data-prog>Reading run 0 of 101</p></section>
    <section><div class="skel" style="height:150px"><div class="bone big"></div><div class="bone"></div><div class="bone short"></div></div>
      <p class="faint" style="font-size:var(--step--1);margin-top:8px;text-align:center">Loading card: a light sweeps along the edge instead of a grey shimmer.</p></section>
  </div>`;
  let frac = 0;
  const bar = el.querySelector('.leds.progress'), label = el.querySelector('[data-prog]');
  stopRunner = runRunner(el.querySelector('[data-runner]'), el.querySelector('[data-frames]'), () => frac);
  const tick = setInterval(() => {
    frac = (frac + 0.012) % 1.08;
    setLedProgress(bar, Math.min(1, frac));
    label.textContent = frac >= 1 ? '101 runs ready. 2 rides skipped.' : `Reading run ${Math.round(frac * 101)} of 101`;
  }, 60);
  const prev = stopRunner; stopRunner = () => { prev(); clearInterval(tick); };
}

document.querySelectorAll('[data-dir]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-dir]').forEach(x => x.setAttribute('aria-pressed', x === b));
  document.body.dataset.direction = b.dataset.dir;
  if (b.dataset.dir === 'bib' && document.body.dataset.theme === 'dark') setTheme('light'); else renderAll();
}));
document.querySelectorAll('[data-theme-btn]').forEach(b => b.addEventListener('click', () => setTheme(b.dataset.themeBtn)));
document.querySelector('[data-replay]').addEventListener('click', () => renderAll(true));
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#/"]'); if (a) e.preventDefault(); });

function setTheme(t) {
  document.body.dataset.theme = t;
  document.querySelectorAll('[data-theme-btn]').forEach(x => x.setAttribute('aria-pressed', x.dataset.themeBtn === t));
  renderAll();
}

renderAll(true);
