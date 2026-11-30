// Distance page: tabs, progression, ranked list with filters, compare selection.
import { DISTANCES, state, ranked, progression, periodCompare, fmtTime, fmtGap, fmtDist, fmtDate, fmtDay, bestSummary } from './core.js';
import { progressionChart, attachProgression, chartWidth } from './charts.js';
import { moveIndicator, wireGlow } from './motion.js';
import { icon, chips, removeChip, readFilters, writeFilters, filterSheet, toggle, wireSwitches } from './ui.js';

let heat = false;

export function renderDistance(main, key, go) {
  const dist = DISTANCES.find(d => d.key === key) ?? DISTANCES[1];
  const tabs = DISTANCES.filter(d => state.shownDistances.has(d.key));
  const summary = bestSummary(dist);
  main.innerHTML = `
  <div class="view-in">
    <nav class="tabs" role="tablist" aria-label="Distance">${tabs.map(d => `<a role="tab" href="#/d/${d.key}" aria-selected="${d.key === dist.key}">${d.label}</a>`).join('')}<span class="tabs-ind" aria-hidden="true"></span></nav>
    <div class="dist-hero" style="view-transition-name: best-${dist.key}">
      <div><h1 class="sr">${dist.label} times</h1>
        ${summary ? `<span class="num you-text hero-time">${fmtTime(summary.time)}</span><p>Best ${dist.label} · ${fmtDay(summary.date)} · ${summary.attempts} attempts</p>` : `<span class="num faint">-</span><p>No ${dist.label} yet</p>`}
      </div>
      ${periodLine(dist)}
    </div>
    <div class="filterbar" data-filters></div>
    <div data-body></div>
  </div>`;
  const ind = main.querySelector('.tabs-ind');
  requestAnimationFrame(() => {
    const prev = sessionStorage.getItem('tabLeft');
    if (prev) { ind.style.left = prev; ind.style.width = sessionStorage.getItem('tabWidth'); }
    moveIndicator(ind, main.querySelector('[aria-selected="true"]'), { lane: true });
    sessionStorage.setItem('tabLeft', ind.style.left); sessionStorage.setItem('tabWidth', ind.style.width);
  });
  swipe(main.querySelector('[data-body]'), dir => { const i = tabs.indexOf(dist) + dir; if (tabs[i]) go(`#/d/${tabs[i].key}`); });
  renderBody(main, dist, go);
}

function periodLine(dist) {
  const p = periodCompare(dist);
  if (p.recent == null || p.before == null) return '';
  const d = p.before - p.recent;
  return `<p class="muted period" style="font-weight:650;max-width:30ch">Last 3 months <b class="num ${d > 0 ? 'you-text' : 'behind-text'}">${fmtTime(p.recent)}</b>, the 3 before <b class="num">${fmtTime(p.before)}</b>. ${d > 0 ? `${fmtGap(-d).slice(1)} quicker.` : 'Flat for now.'}</p>`;
}

function renderBody(main, dist, go) {
  const f = readFilters();
  const list = ranked(dist, f, { heat });
  chartWidth(main.clientWidth - 40);
  const pts = progression(dist, f);
  const sel = new Set();
  main.querySelector('[data-filters]').innerHTML = `<button class="btn filter-btn" data-act="filters">${icon('filter')} Filters</button>${chips(f, dist)}<span class="chip-count" aria-live="polite">${list.count} ${list.count === 1 ? 'run' : 'runs'}</span>`;
  const body = main.querySelector('[data-body]');
  if (!list.rows.length) {
    body.innerHTML = `<div class="panel empty"><h3>No ${dist.label} times match</h3><p>${emptyReason(f, dist)}</p><button class="btn" data-act="clear">Clear filters</button></div>`;
  } else {
    body.innerHTML = `
      <section class="panel glow">${progressionChart(pts)}<p class="faint" style="font-size:var(--step--1);margin-top:6px">Each dot is one attempt. The line is your best so far. Faster is higher.</p></section>
      <section class="section">
        <div class="section-head"><h2>Ranked</h2>${toggle('heat', heat, 'Adjust for heat', '')}</div>
        ${heat ? '<p class="muted" style="margin:-4px 0 10px">Times shown as if run at 15°C. An estimate, about 0.6% per degree above 15°C.</p>' : ''}
        <ol class="rank-list panel" style="padding:4px 14px">${list.rows.map(x => row(x, dist)).join('')}</ol>
      </section>
      <div class="compare-bar" hidden><span data-sel>Pick one more run</span><a class="btn btn-primary" data-go hidden>Compare</a></div>`;
    attachProgression(body, pts, run => go(`#/r/${run.id}`));
    wireGlow(body);
    wireSwitches(body, (k, v) => { heat = v; renderBody(main, dist, go); });
    body.querySelectorAll('.tick').forEach(t => t.addEventListener('click', () => {
      const id = t.dataset.id;
      sel.has(id) ? sel.delete(id) : sel.size < 2 && sel.add(id);
      body.querySelectorAll('.tick').forEach(x => x.setAttribute('aria-checked', sel.has(x.dataset.id)));
      const bar = body.querySelector('.compare-bar'), goBtn = bar.querySelector('[data-go]');
      bar.hidden = sel.size === 0; goBtn.hidden = sel.size < 2;
      bar.querySelector('[data-sel]').textContent = sel.size === 2 ? `${dist.label} against ${dist.label}` : 'Pick one more run';
      if (sel.size === 2) { const [a, b] = [...sel]; goBtn.href = `#/c/${a}/${b}?m=${dist.m}`; }
    }));
  }
  main.querySelector('[data-act="filters"]').addEventListener('click', () => filterSheet(f, dist, nf => { writeFilters(nf); renderBody(main, dist, go); }));
  main.querySelectorAll('[data-unchip]').forEach(b => b.addEventListener('click', () => { writeFilters(removeChip(f, b.dataset.unchip)); renderBody(main, dist, go); }));
  main.querySelector('[data-act="clear"]')?.addEventListener('click', () => { writeFilters(removeChip(removeChip(removeChip(removeChip(removeChip(removeChip(f, 'period'), 'only'), 'route'), 'hot'), 'type'), 'hidden')); renderBody(main, dist, go); });
}

function row(x, dist) {
  const r = x.run;
  const tags = [state.races.has(r.id) ? '<span class="tag race">Race</span>' : '', state.hidden.has(r.id) ? '<span class="tag">Hidden</span>' : '', x.suspect ? `<span class="tag warn">${icon('alert')} Check GPS</span>` : ''].join('');
  const len = `${fmtDist(r.distM)} run${x.startM ? `, from ${(x.startM / 1000).toFixed(1)} km` : ''}`;
  if (x.near) return `<li class="rank-row near"><span class="rk">~</span><div><div class="main-line"><span class="num t">~${fmtTime(x.time)}</span><span class="muted">GPS ${fmtDist(r.distM, 2)}</span></div><div class="meta"><span>${fmtDate(r.date)}</span><span>Not counted as a best</span></div></div><a class="btn btn-quiet" href="#/r/${r.id}">View</a></li>`;
  return `<li class="rank-row ${x.rank <= 3 ? 'top' : ''} ${x.suspect ? 'suspect' : ''}">
    <span class="rk">${x.suspect ? '?' : x.rank}</span>
    <div><div class="main-line"><a class="num t" href="#/r/${r.id}" style="color:inherit;text-decoration:none">${fmtTime(x.time)}</a>${x.rank === 1 ? '<span class="you-text" style="font-weight:750">Best</span>' : `<span class="muted num" style="font-size:.95rem">${fmtGap(x.gap)}</span>`}${tags}</div>
      <div class="meta"><span>${fmtDate(r.date)}</span><span>${len}</span>${r.tempC != null ? `<span>${r.tempC}°C</span>` : ''}</div></div>
    <div class="acts">${x.rank > 1 && !x.suspect ? `<a class="btn btn-quiet" href="#/c/${r.id}/best-${dist.key}" aria-label="Compare ${fmtDate(r.date)} with your best">vs best</a>` : ''}<button class="tick" role="checkbox" aria-checked="false" data-id="${r.id}" aria-label="Select ${fmtDate(r.date)} to compare"><i>${icon('check')}</i></button></div>
  </li>`;
}

function emptyReason(f, dist) {
  if (f.route) return `None of your runs on that route covered ${dist.label}. Remove the route filter to see all of them.`;
  if (f.type === 'race') return `You have not marked a ${dist.label} race yet. Open a run and choose "This was a race".`;
  if (f.period !== 'all') return 'Nothing in this period. Try a longer one.';
  return `Your longest run is shorter than ${dist.label} so far.`;
}

function swipe(el, cb) {
  let x0 = null, y0 = null;
  el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) cb(dx < 0 ? 1 : -1); x0 = null; }, { passive: true });
}
