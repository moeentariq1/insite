// Shared components: icons, segmented control, switch, listbox, sheet, confirm, toast, filters.
import { ROUTES, RUNS, applyFilters, defaultFilters, fmtDate, NOW } from './core.js';
import { moveIndicator } from './motion.js';

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  bests: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  runs: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  trends: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  upload: '<path d="M12 15V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  down: '<path d="m6 9 6 6 6-6"/>', back: '<path d="m15 18-6-6 6-6"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  filter: '<path d="M3 5h18M6 12h12M10 19h4"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  hide: '<path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s4 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/>',
  flag: '<path d="M4 22V4a1 1 0 0 1 1-1h12l-2 5 2 5H5"/>', swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  temp: '<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>', refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M3 21v-5h5"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
  watch: '<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 6l1-4h4l1 4M9 18l1 4h4l1-4"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>', save: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
};
export const icon = (name, label) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${P[name] ?? ''}</svg>`;

// ---------- segmented control ----------
export const seg = (name, opts, value, label) =>
  `<div class="seg" role="group" aria-label="${label}" data-seg="${name}"><span class="seg-thumb" aria-hidden="true"></span>${opts.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${v === value}">${t}</button>`).join('')}</div>`;

export function wireSeg(root, onChange) {
  root.querySelectorAll('[data-seg]').forEach(s => {
    const thumb = s.querySelector('.seg-thumb');
    const place = () => moveIndicator(thumb, s.querySelector('[aria-pressed="true"]'));
    requestAnimationFrame(place);
    s.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      s.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      place(); onChange(s.dataset.seg, b.dataset.v);
    });
  });
}

// ---------- switch ----------
export const toggle = (name, on, title, sub = '') =>
  `<div class="switch-row"><div><span id="lbl-${name}">${title}</span>${sub ? `<small>${sub}</small>` : ''}</div><button type="button" class="switch" role="switch" aria-checked="${on}" aria-labelledby="lbl-${name}" data-switch="${name}"></button></div>`;

export function wireSwitches(root, onChange) {
  root.querySelectorAll('[data-switch]').forEach(b => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', on); onChange(b.dataset.switch, on);
  }));
}

// ---------- listbox (custom dropdown, keyboard accessible) ----------
export const listbox = (name, opts, value, label) => {
  const cur = opts.find(o => o[0] === value) ?? opts[0];
  return `<div class="lb" data-lb="${name}"><span class="sr" id="lb-${name}-l">${label}</span>
    <button type="button" class="lb-btn" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="lb-${name}-l lb-${name}-v"><span id="lb-${name}-v">${cur[1]}</span>${icon('down')}</button>
    <ul class="lb-list" role="listbox" tabindex="-1" aria-labelledby="lb-${name}-l" hidden>${opts.map(([v, t, sub]) => `<li role="option" data-v="${v ?? ''}" aria-selected="${v === value}"><span>${t}</span>${sub ? `<small class="muted">${sub}</small>` : ''}</li>`).join('')}</ul></div>`;
};

export function wireListboxes(root, onChange) {
  root.querySelectorAll('[data-lb]').forEach(lb => {
    const btn = lb.querySelector('.lb-btn'), list = lb.querySelector('.lb-list'), items = [...list.children];
    let active = Math.max(0, items.findIndex(i => i.getAttribute('aria-selected') === 'true'));
    const open = (o) => { list.hidden = !o; btn.setAttribute('aria-expanded', o); o ? lb.setAttribute('data-open', '') : lb.removeAttribute('data-open'); if (o) { mark(); list.focus(); } };
    const mark = () => items.forEach((it, i) => it.toggleAttribute('data-active', i === active));
    const choose = (i) => { items.forEach((it, k) => it.setAttribute('aria-selected', k === i)); btn.querySelector('span').textContent = items[i].firstElementChild.textContent; open(false); btn.focus(); onChange(lb.dataset.lb, items[i].dataset.v || null); };
    btn.addEventListener('click', () => open(list.hidden));
    items.forEach((it, i) => it.addEventListener('click', () => choose(i)));
    list.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { active = Math.min(items.length - 1, active + 1); mark(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { active = Math.max(0, active - 1); mark(); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ') { choose(active); e.preventDefault(); }
      else if (e.key === 'Escape') { open(false); btn.focus(); }
    });
    document.addEventListener('pointerdown', e => { if (!lb.contains(e.target)) open(false); });
  });
}

// ---------- sheet, confirm, toast ----------
export function openSheet(html, wire) {
  const d = document.getElementById('sheet');
  d.innerHTML = `<div class="sheet-inner"><div class="sheet-grab"></div>${html}</div>`;
  d.showModal();
  d.addEventListener('click', e => { if (e.target === d) d.close(); }, { once: true });
  wire?.(d);
  return d;
}

export function confirmDialog(title, body, ok = 'Delete', danger = true) {
  return new Promise(res => {
    const d = document.getElementById('confirm');
    d.innerHTML = `<div class="sheet-inner"><h2>${title}</h2><p>${body}</p><div class="sheet-actions"><button class="btn" value="no">Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" value="yes">${ok}</button></div></div>`;
    d.showModal();
    d.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { d.close(); res(b.value === 'yes'); }));
    d.addEventListener('cancel', () => res(false), { once: true });
  });
}

let toastT;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.dataset.show = '';
  clearTimeout(toastT); toastT = setTimeout(() => delete t.dataset.show, 2600);
}

// ---------- filters: URL state, chips, sheet ----------
export function readFilters() {
  const q = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const f = defaultFilters();
  if (q.get('period')) f.period = q.get('period');
  f.from = q.get('from'); f.to = q.get('to');
  f.only = q.get('only') === '1'; f.route = q.get('route'); f.hot = q.get('hot') === '1';
  f.type = q.get('type') ?? 'all'; f.showHidden = q.get('hidden') === '1';
  return f;
}

export function writeFilters(f) {
  const q = new URLSearchParams();
  if (f.period !== 'all') q.set('period', f.period);
  if (f.period === 'custom') { if (f.from) q.set('from', f.from); if (f.to) q.set('to', f.to); }
  if (f.only) q.set('only', '1'); if (f.route) q.set('route', f.route); if (f.hot) q.set('hot', '1');
  if (f.type !== 'all') q.set('type', f.type); if (f.showHidden) q.set('hidden', '1');
  const base = location.hash.split('?')[0] || '#/';
  history.replaceState(null, '', base + (q.toString() ? '?' + q : ''));
}

const PERIODS = [['4w', '4 weeks'], ['3m', '3 months'], ['year', 'This year'], ['all', 'All time'], ['custom', 'Custom']];
const monthsList = () => { const out = []; const d = new Date(2026, 5, 1); while (d <= NOW) { out.push([`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, fmtDate(d, { month: 'long', year: 'numeric' })]); d.setMonth(d.getMonth() + 1); } return out; };

export function chips(f, dist) {
  const c = [];
  const label = PERIODS.find(p => p[0] === f.period)?.[1];
  const mon = v => fmtDate(new Date(v + '-01T00:00:00'), { month: 'short', year: 'numeric' });
  if (f.period !== 'all') c.push(['period', f.period === 'custom' ? `${f.from ? mon(f.from) : 'Start'} to ${f.to ? mon(f.to) : 'now'}` : label]);
  if (f.only && dist) c.push(['only', `Only ~${dist.label} runs`]);
  if (f.route) c.push(['route', ROUTES[f.route].name]);
  if (f.hot) c.push(['hot', 'No hot runs']);
  if (f.type !== 'all') c.push(['type', f.type === 'race' ? 'Races' : 'Long runs']);
  if (f.showHidden) c.push(['hidden', 'Showing hidden']);
  return c.map(([k, t]) => `<span class="chip">${t}<button type="button" data-unchip="${k}" aria-label="Remove ${t}">${icon('x')}</button></span>`).join('');
}

export function removeChip(f, k) {
  if (k === 'period') { f.period = 'all'; f.from = f.to = null; }
  if (k === 'only') f.only = false; if (k === 'route') f.route = null; if (k === 'hot') f.hot = false;
  if (k === 'type') f.type = 'all'; if (k === 'hidden') f.showHidden = false;
  return f;
}

export function filterSheet(f, dist, onApply) {
  const draft = { ...f };
  const count = () => applyFilters(RUNS, draft, dist).length;
  const routeOpts = [[null, 'Any route'], ...Object.values(ROUTES).map(r => [r.id, r.name, `${RUNS.filter(x => x.route === r.id).length} runs`])];
  const months = monthsList();
  const html = `<h2>Filter runs</h2>
    <div class="field"><span class="field-label">Period</span>${seg('period', PERIODS, draft.period, 'Period')}
      <div class="custom-range" ${draft.period === 'custom' ? '' : 'hidden'} style="display:grid;gap:8px;grid-template-columns:1fr 1fr">
        ${listbox('from', months, draft.from ?? months[0][0], 'From')}${listbox('to', months, draft.to ?? months.at(-1)[0], 'To')}</div></div>
    ${dist ? `<div class="field">${toggle('only', draft.only, `Only ~${dist.label} runs`, `Whole runs of about ${dist.label}, not a ${dist.label} inside a longer run`)}</div>` : ''}
    <div class="field"><span class="field-label">Same route</span>${listbox('route', routeOpts, draft.route, 'Route')}</div>
    <div class="field">${toggle('hot', draft.hot, 'Hide hot runs', 'Leaves out runs at 28°C or more. Runs with no weather stay in.')}</div>
    <div class="field"><span class="field-label">Type</span>${seg('type', [['all', 'All'], ['race', 'Races'], ['long', 'Long runs']], draft.type, 'Type')}</div>
    <div class="field">${toggle('hidden', draft.showHidden, 'Show hidden runs', 'Runs you hid for bad GPS')}</div>
    <div class="sheet-actions"><button class="btn" data-act="reset">Clear all</button><button class="btn btn-primary" data-act="apply">Show <span data-count>${count()}</span> runs</button></div>`;
  openSheet(html, d => {
    const upd = () => { d.querySelector('[data-count]').textContent = count(); };
    wireSeg(d, (k, v) => { draft[k] = v; if (k === 'period') d.querySelector('.custom-range').hidden = v !== 'custom'; if (v === 'custom') { draft.from ??= months[0][0]; draft.to ??= months.at(-1)[0]; } upd(); });
    wireSwitches(d, (k, v) => { draft[k === 'hidden' ? 'showHidden' : k] = v; upd(); });
    wireListboxes(d, (k, v) => { draft[k] = v; upd(); });
    d.querySelector('[data-act="reset"]').addEventListener('click', () => { Object.assign(draft, defaultFilters()); d.close(); onApply({ ...draft }); });
    d.querySelector('[data-act="apply"]').addEventListener('click', () => { d.close(); onApply({ ...draft }); });
  });
}
