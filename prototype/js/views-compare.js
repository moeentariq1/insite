// Compare two runs: plain-English headline, pacer lights, gap chart, splits.
import { RUNS, DISTANCES, compare, bestSummary, bestWindow, fmtTime, fmtDist, fmtDay, fmtDate, similarTo } from './core.js';
import { gapChart, attachGap, chartWidth } from './charts.js';
import { icon, listbox, wireListboxes } from './ui.js';
import { wireGlow } from './motion.js';

export function renderCompare(main, aId, bId, query, go) {
  let a = RUNS.find(r => r.id === aId);
  let dist = null;
  let b;
  if (bId?.startsWith('best-')) { dist = DISTANCES.find(d => d.key === bId.slice(5)); b = bestSummary(dist).run; }
  else b = RUNS.find(r => r.id === bId);
  const m = dist?.m ?? (query.get('m') ? +query.get('m') : null);
  if (m) dist ??= DISTANCES.find(d => d.m === m);
  if (!a || !b) { main.innerHTML = '<div class="panel empty"><h3>Those runs are not here</h3><p>They may have been deleted or hidden.</p><a class="btn" href="#/runs">All runs</a></div>'; return; }

  const wa = m ? bestWindow(a, m) : null, wb = m ? bestWindow(b, m) : null;
  chartWidth(main.clientWidth - 40);
  const cmp = compare(a, b, { m, aStart: wa?.startM ?? 0, bStart: wb?.startM ?? 0 });
  const roleA = a.date.toDateString() === RUNS.at(-1).date.toDateString() ? 'Today' : fmtDay(a.date);
  const isBest = dist && bestSummary(dist).run.id === b.id;
  const roleB = isBest ? 'Best' : 'Then';
  const total = Math.round(cmp.total);
  const winner = total >= 0 ? roleA === 'Today' ? 'Today' : fmtDate(a.date) : roleB === 'Best' ? 'Your best' : fmtDate(b.date);
  const big = cmp.kmRows.reduce((x, y) => (Math.abs(y.diff) > Math.abs(x.diff) ? y : x));
  const head = total === 0 ? 'Dead level at the line.' : `${winner} was ${Math.abs(total)}s faster.`;
  const sub = Math.abs(Math.round(big.diff)) >= 3 ? `Most of it came in km ${big.km} (${Math.abs(Math.round(big.diff))}s).` : 'Even all the way through.';
  const windowNote = (w, r) => w && (w.startM > 0 || r.distM - m > 200) ? `${dist.label} inside your ${fmtDist(r.distM)}, from ${(w.startM / 1000).toFixed(1)} km` : fmtDist(m ?? r.distM);
  const others = RUNS.filter(r => r.id !== a.id && r.distM >= (m ?? a.distM * 0.9)).slice(-30).reverse();

  main.innerHTML = `
  <div class="view-in">
    <a class="btn btn-quiet" href="${dist ? `#/d/${dist.key}` : `#/r/${a.id}`}" style="padding-left:0">${icon('back')} Back</a>
    <div class="legend" style="margin-top:8px">
      <span class="who a"><i></i>${roleA === 'Today' ? 'Today, ' + fmtDate(a.date) : fmtDay(a.date)}</span>
      <span class="who b"><i></i>${roleB === 'Best' ? 'Best, ' : ''}${fmtDate(b.date)}</span>
      <button class="btn btn-quiet" data-act="swap">${icon('swap')} Swap</button>
    </div>
    <h1 class="cmp-head">${head}</h1>
    <p class="muted" style="font-weight:600">${sub} Compared over ${fmtDist(cmp.lenM, 2)}.</p>
    <p class="faint" style="font-size:var(--step--1);margin-top:4px">Green: ${windowNote(wa, a)}. Blue: ${windowNote(wb, b)}.</p>

    <section class="panel glow section">
      <div class="lane" aria-hidden="true"><span class="light b" style="left:14px"></span><span class="light a" style="left:14px"></span></div>
      ${gapChart(cmp)}
      <p class="faint" style="font-size:var(--step--1)">Drag along the chart to move the lights. Above the line, green was ahead.</p>
    </section>

    <section class="section">
      <div class="section-head"><h2>Km by km</h2></div>
      <div class="panel" style="padding:6px 12px;overflow-x:auto">
        <table class="split-table"><thead><tr><th scope="col">Km</th><th scope="col"><span class="you-text">Green</span></th><th scope="col"><span class="pacer-text">Blue</span></th><th scope="col">Difference</th></tr></thead>
        <tbody>${cmp.kmRows.map(k => `<tr><td>${k.km}${k.partial ? ` <span class="faint">(${k.partial} m)</span>` : ''}</td><td class="${k.a < k.b ? 'faster' : ''}">${fmtTime(k.a)}</td><td class="${k.b < k.a ? 'faster' : ''}">${fmtTime(k.b)}</td><td class="${k.diff > 0 ? 'diff-up' : k.diff < 0 ? 'diff-down' : ''}">${k.diff > 0 ? '▲ ' : k.diff < 0 ? '▼ ' : ''}${Math.abs(Math.round(k.diff))}s</td></tr>`).join('')}</tbody></table>
      </div>
    </section>

    <section class="section">
      <div class="section-head"><h2>Compare with another run</h2></div>
      <div style="display:grid;gap:10px;max-width:520px">
        ${listbox('other', others.map(r => [r.id, `${fmtDay(r.date)} · ${fmtDist(r.distM)}`, fmtTime(r.elapsed)]), b.id, 'Blue run')}
        <div class="btn-row">${dist ? '' : `<a class="btn" href="#/c/${a.id}/best-5k">vs best 5k</a>`}${similarTo(a) ? `<a class="btn" href="#/c/${a.id}/${similarTo(a).id}">vs last similar</a>` : ''}</div>
      </div>
    </section>
  </div>`;

  const lights = { a: main.querySelector('.light.a'), b: main.querySelector('.light.b') };
  const lane = main.querySelector('.lane');
  const place = (frac, g) => {
    const w = lane.clientWidth - 28;
    const aT = (a.track[(wa?.startM ?? 0) / 10 + Math.round(frac * (cmp.gap.length - 1))] - a.track[(wa?.startM ?? 0) / 10]);
    const pace = aT / Math.max(1, frac * cmp.lenM); // s per m for green
    const behindM = pace ? g / pace : 0;            // blue's distance gap at the same moment
    lights.a.style.left = `${14 + frac * w}px`;
    lights.b.style.left = `${14 + Math.max(0, Math.min(w, (frac - behindM / cmp.lenM) * w))}px`;
  };
  attachGap(main, cmp, a, place);
  place(1, cmp.total);
  wireGlow(main);
  main.querySelector('[data-act="swap"]').addEventListener('click', () => go(`#/c/${b.id}/${a.id}${m ? `?m=${m}` : ''}`));
  wireListboxes(main, (k, v) => go(`#/c/${a.id}/${v}${m ? `?m=${m}` : ''}`));
}
