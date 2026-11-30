'use client';
// Filters button (phones: opens the panel in place), active filters as removable chips, and the live count.
import type { Dataset, Distance, Filters } from '@/core/types';
import { defaultFilters } from '@/core/filters';
import { fmtDate } from '@/core/format';
import { PERIOD_LABELS } from '@/lib/filters-url';
import { Icon } from '@/components/ui/Icon';

type ChipKey = 'period' | 'only' | 'route' | 'hot' | 'type' | 'showHidden';

const month = (ym: string) => fmtDate(new Date(`${ym}-01T00:00:00`), { month: 'short', year: 'numeric' });

function chipsFor(f: Filters, ds: Dataset, dist: Distance): [ChipKey, string][] {
  const out: [ChipKey, string][] = [];
  if (f.period !== 'all') out.push(['period', f.period === 'custom' ? `${f.from ? month(f.from) : 'Start'} to ${f.to ? month(f.to) : 'now'}` : PERIOD_LABELS[f.period]]);
  if (f.only) out.push(['only', `Only ~${dist.label} runs`]);
  if (f.route) out.push(['route', ds.routes.find(r => r.key === f.route)?.name ?? 'One route']);
  if (f.hot) out.push(['hot', 'No hot runs']);
  if (f.type !== 'all') out.push(['type', f.type === 'race' ? 'Races' : 'Long runs']);
  if (f.showHidden) out.push(['showHidden', 'Showing hidden']);
  return out;
}

export function removeChip(f: Filters, key: ChipKey): Filters {
  const d = defaultFilters();
  if (key === 'period') return { ...f, period: d.period, from: null, to: null };
  return { ...f, [key]: d[key] };
}

interface Props {
  ds: Dataset;
  dist: Distance;
  filters: Filters;
  count: number;
  open: boolean;
  panelId: string;
  onToggle(): void;
  onChange(f: Filters): void;
}

export function FilterBar({ ds, dist, filters, count, open, panelId, onToggle, onChange }: Props) {
  return (
    <div className="filterbar">
      <button type="button" className="btn filter-btn" aria-expanded={open} aria-controls={panelId} onClick={onToggle}><Icon name="filter" size={18} /> {open ? 'Hide filters' : 'Filters'}</button>
      {chipsFor(filters, ds, dist).map(([key, text]) => (
        <span className="chip" key={key}>
          {text}
          <button type="button" aria-label={`Remove filter: ${text}`} onClick={() => onChange(removeChip(filters, key))}><Icon name="x" size={14} /></button>
        </span>
      ))}
      <span className="chip-count" aria-live="polite">{count} {count === 1 ? 'run' : 'runs'}</span>
    </div>
  );
}
