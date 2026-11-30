// Home: latest run in context, bests board, this week.
import { DISTANCES, state, latestContext, bestSummary, thisWeek, weeks, fmtTime, fmtGap, fmtDist, fmtPace, paceOf, fmtDay, fmtDate, ago, ROUTES } from './core.js';
import { spark, drawIn } from './charts.js';
import { roll, photoFinish } from './motion.js';
import { icon } from './ui.js';

export function renderHome(main, { replay }) {
  const L = latestContext();
  const r = L.run;
  const best = [...L.inside].reverse().find(x => x.newBest) ?? null;
  const top = L.inside.filter(x => x !== best && x.rank <= 3);
  const faster = L.paceDiff != null && L.paceDiff > 0;
  const prevLine = L.prev
    ? `${faster ? '<em>' : ''}${Math.abs(Math.round(L.paceDiff))}s ${faster ? 'faster' : 'slower'}${faster ? '</em>' : ''} than ${fmtDay(L.prev.date)}`
    : 'Your first run this long';
  const wk = thisWeek();
  const wks = weeks(12);
  const maxKm = Math.max(...wks.map(w => w.km), wk.usualKm) * 1.1;
  const avg4 = wks.slice(-5, -1).reduce((a, w) => a + w.km, 0) / 4;
  const dayName = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][wk.dayIdx];
  const ahead = wk.usualKm ? Math.round((wk.ahead - 1) * 100) : 0;
  const shown = DISTANCES.filter(d => state.shownDistances.has(d.key)).map(d => ({ d, s: bestSummary(d) })).filter(x => x.s);

  main.innerHTML = `
  <div class="view-in">
    <section class="panel latest glow" style="--k:0" aria-labelledby="latest-h">
      <p class="latest-when">${icon('route')} ${fmtDay(r.date)} · ${ROUTES[r.route].name}</p>
      <h1 class="latest-head" id="latest-h">${prevLine}</h1>
      <p class="latest-sub">${L.prev ? `Same route, ${fmtDist(r.distM)} against ${fmtDist(L.prev.distM)}. Compared on average pace.` : ''}</p>
      <div class="latest-stats">
        <div class="stat"><span class="num">${fmtDist(r.distM, 2)}</span><small>distance</small></div>
        <div class="stat"><span class="num">${fmtTime(r.elapsed)}</span><small>time</small></div>
        <div class="stat"><span class="num">${fmtPace(paceOf(r))}</span><small>pace</small></div>
        ${r.tempC != null ? `<div class="stat"><span class="num">${r.tempC}°C</span><small>feels like</small></div>` : ''}
      </div>
      ${best ? `<div class="pb-strip photo-finish" id="pb">
          <div><span class="num pb-time" data-roll>${fmtTime(best.time)}</span></div>
          <p>New ${best.dist.label} best<small>${best.beat ? `${Math.round(best.beat)}s faster than your old best` : 'Your first one'}${top.length ? ` · also ${top[0].newBest ? 'a new' : `your ${ord(top[0].rank)} fastest`} ${top[0].dist.label}${top[0].newBest ? ' best' : ''}` : ''}</small></p>
        </div>` : top.length ? `<p class="you-text" style="font-weight:700">${ord(top[0].rank)} fastest ${top[0].dist.label} of ${top[0].of}</p>` : ''}
      <div class="btn-row" style="margin-top:16px">
        ${L.prev ? `<a class="btn magnetic" href="#/c/${r.id}/${L.prev.id}">${icon('swap')} vs last similar</a>` : ''}
        ${best ? `<a class="btn btn-primary magnetic" href="#/d/${best.dist.key}">See all ${best.dist.label} times</a>` : `<a class="btn magnetic" href="#/r/${r.id}">Run details</a>`}
      </div>
    </section>

    <div class="grid-2 section">
      <section style="--k:1" aria-labelledby="bests-h">
        <div class="section-head"><h2 id="bests-h">Your bests</h2><a href="#/d/5k">All distances</a></div>
        <div class="panel board">
          ${shown.map(({ d, s }) => `
          <a class="board-row glow" href="#/d/${d.key}" style="view-transition-name: best-${d.key}">
            <span class="board-dist">${d.label}</span>
            <span><span class="num board-time">${fmtTime(s.time)}</span><br><span class="board-meta">${fmtDate(s.date)}${s.change ? ` · <span class="you-text">${fmtGap(s.change)}</span>` : ''} · improved ${ago(s.date)}</span></span>
            ${spark(s.points)}
          </a>`).join('')}
        </div>
      </section>

      <section style="--k:2" aria-labelledby="week-h">
        <div class="section-head"><h2 id="week-h">This week</h2><button class="link" style="background:none;border:0" data-act="weeks" aria-expanded="false">Last 12 weeks</button></div>
        <div class="panel glow">
          <p><span class="num" style="font-size:var(--step-3)">${wk.km.toFixed(1)}</span> <span class="muted" style="font-weight:700">km so far</span></p>
          <p class="muted">Usually ${wk.usualKm.toFixed(1)} km by ${dayName}</p>
          <div class="week-lane" role="img" aria-label="${wk.km.toFixed(1)} km so far, usually ${wk.usualKm.toFixed(1)} km by now">
            <div class="week-fill" style="width:${Math.min(100, (wk.km / maxKm) * 100)}%"></div>
            <div class="week-usual" style="left:${(wk.usualKm / maxKm) * 100}%"><span>usual</span></div>
          </div>
          ${ahead >= 25 ? `<div class="notice" style="margin-top:14px">${icon('alert')}<p><b>${ahead}% ahead of your usual by ${dayName}.</b> If your long run goes ahead as normal, this week ends near ${Math.round(wk.km + 11)} km, about ${Math.round(((wk.km + 11) / avg4 - 1) * 100)}% above your 4-week average. Easing off is the safer choice for your shins.</p></div>` : ''}
          <div class="week-bars" hidden aria-label="Kilometres per week, last 12 weeks">
            <div class="week-avg" style="bottom:${(avg4 / maxKm) * 100}%"></div>
            ${wks.map(w => `<div class="bar ${w.current ? 'current' : ''}"><i style="height:${(w.km / maxKm) * 100}%"></i><span>${fmtDate(w.start, { day: 'numeric', month: 'numeric' })}</span></div>`).join('')}
          </div>
        </div>
      </section>
    </div>
  </div>`;

  main.querySelectorAll('.board-spark path').forEach(p => drawIn(p, 1000));
  const pb = main.querySelector('#pb');
  if (pb && replay) { roll(pb.querySelector('[data-roll]')); setTimeout(() => photoFinish(pb), 250); }
  main.querySelector('[data-act="weeks"]').addEventListener('click', e => {
    const bars = main.querySelector('.week-bars'); bars.hidden = !bars.hidden;
    e.currentTarget.setAttribute('aria-expanded', !bars.hidden);
    if (!bars.hidden) bars.querySelectorAll('.bar i').forEach((b, i) => b.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 520, delay: i * 35, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'backwards' }));
  });
}

const ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
export { ord };
