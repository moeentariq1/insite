'use client';
// One ranked list per distance. Near-misses and GPS-suspect efforts sit at the bottom, unranked.
import { useState } from 'react';
import Link from 'next/link';
import type { Dataset, Distance, Units } from '@/core/types';
import type { RankedRow } from '@/core/rankings';
import { isInsideLonger } from '@/core/distances';
import { fmtDate, fmtDist, fmtGap, fmtStretch, fmtTime } from '@/core/format';
import { Icon } from '@/components/ui/Icon';

interface Props {
  ds: Dataset;
  dist: Distance;
  rows: RankedRow[];
  units: Units;
  selected: readonly string[];
  onToggle(id: string): void;
  /** Compare this run with the best, on the same page. */
  onVsBest(id: string): void;
}

/** Enough to see the top of the table on a phone without a long scroll. */
const FIRST_ROWS = 10;

export function RankedList({ ds, dist, rows, units, selected, onToggle, onVsBest }: Props) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, FIRST_ROWS);
  return (
    <>
    <ol className="rank-list panel">
      {shown.map(row => row.near
        ? <NearRow key={row.run.id} row={row} units={units} />
        : <Row key={row.run.id} ds={ds} dist={dist} row={row} units={units} checked={selected.includes(row.run.id)} onToggle={onToggle} onVsBest={onVsBest} />)}
    </ol>
    {rows.length > FIRST_ROWS && (
      <button type="button" className="btn rank-more" onClick={() => setAll(a => !a)} aria-expanded={all}>
        {all ? 'Show the top 10' : `Show all ${rows.length}`}
      </button>
    )}
    </>
  );
}

function NearRow({ row, units }: { row: RankedRow; units: Units }) {
  return (
    <li className="rank-row near">
      <span className="rk"><span aria-hidden="true">~</span><span className="sr">Not ranked</span></span>
      <div>
        <div className="main-line"><span className="num t">~{fmtTime(row.time)}</span><span className="muted">GPS {fmtDist(row.run.distM, units, 2)}</span></div>
        <div className="meta"><span>{fmtDate(row.run.date)}</span><span>Just short, not counted as a best</span></div>
      </div>
      <Link className="btn btn-quiet" href={`/r/${row.run.id}`}>View</Link>
    </li>
  );
}

interface RowProps { ds: Dataset; dist: Distance; row: RankedRow; units: Units; checked: boolean; onToggle(id: string): void; onVsBest(id: string): void }

function Row({ ds, dist, row, units, checked, onToggle, onVsBest }: RowProps) {
  const { run } = row;
  const inside = isInsideLonger(run.distM, dist);
  const date = fmtDate(run.date);
  return (
    <li className={`rank-row ${row.rank !== null && row.rank <= 3 ? 'top' : ''} ${row.suspect ? 'suspect' : ''}`}>
      <span className="rk"><span aria-hidden="true">{row.suspect ? '?' : row.rank}</span><span className="sr">{row.rank ? `Rank ${row.rank}` : 'Not ranked'}</span></span>
      <div>
        <div className="main-line">
          <Link className="num t" href={`/r/${run.id}`}>{fmtTime(row.time)}</Link>
          {row.rank === 1 ? <span className="best-tag">Best</span> : <span className="muted num gap">{fmtGap(row.gap)}</span>}
          {ds.races.has(run.id) && <span className="tag race">Race</span>}
          {ds.hidden.has(run.id) && <span className="tag">Hidden</span>}
          {row.suspect && <span className="tag warn"><Icon name="alert" size={12} /> Check GPS</span>}
        </div>
        <div className="meta">
          <span>{date}</span>
          <span>{inside ? fmtStretch(dist.label, dist.m, run.distM, row.startM, units) : `${fmtDist(run.distM, units)} run`}</span>
          {run.tempC !== null && <span>{run.tempC}°C</span>}
        </div>
      </div>
      <div className="acts">
        {row.rank !== null && row.rank > 1 && (
          <button type="button" className="btn btn-quiet" onClick={() => onVsBest(run.id)} aria-label={`Compare ${date} with your best`}>vs best</button>
        )}
        {!row.suspect && (
          <button type="button" className="tick" role="checkbox" aria-checked={checked} aria-label={`Select ${date} to compare`} onClick={() => onToggle(run.id)}>
            <i><Icon name="check" size={14} /></i>
          </button>
        )}
      </div>
    </li>
  );
}
