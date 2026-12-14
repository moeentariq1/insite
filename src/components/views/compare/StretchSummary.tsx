// What the bracket covers: both times and the difference. When the two brackets sit apart,
// StretchPairs lists each km of yellow's bracket against the km in the same place in blue's.
import type { Columns, Bracket as BracketState, Stretch } from '@/core/stretch';
import { cellLabel, rangeLabel } from '@/core/stretch';
import { fmtPace, fmtTime } from '@/core/format';
import type { Ref } from 'react';
import type { Units } from '@/core/types';
import { DiffMark, shownDiff } from './DiffMark';

interface Props {
  /** Lets the panel tell when the summary has scrolled out of sight. */
  ref?: Ref<HTMLDivElement>;
  cols: Columns;
  bracket: BracketState;
  stretch: Stretch;
  units: Units;
}

export function StretchSummary({ ref, cols, bracket, stretch, units }: Props) {
  const rangeA = rangeLabel(cols.a, bracket.a, bracket.len);
  const rangeB = rangeLabel(cols.b, bracket.b, bracket.len);
  const same = rangeA === rangeB;
  // Differences are taken between the times as shown, so the three numbers on screen always add up.
  const d = shownDiff(stretch.timeA, stretch.timeB);
  const verdict = d === 0 ? 'Nothing in it' : d > 0 ? 'Yellow faster' : 'Blue faster';

  return (
    <div className="stretch-sum" aria-live="polite" ref={ref}>
      <p className="stretch-range">
        {same ? `In the bracket: ${rangeA}` : <>In the brackets: yellow {rangeA}, blue {rangeB}</>}
      </p>
      <div className="stretch-totals">
        <div className="stretch-total">
          <span className="stretch-num">{fmtTime(stretch.timeA)}</span>
          <span className="stretch-meta"><span className="key-dot a" aria-hidden="true" /><span className="sr">Yellow, </span>{fmtPace(stretch.timeA / bracket.len, units)}</span>
        </div>
        <div className="stretch-total">
          <span className="stretch-num">{fmtTime(stretch.timeB)}</span>
          <span className="stretch-meta"><span className="key-dot b" aria-hidden="true" /><span className="sr">Blue, </span>{fmtPace(stretch.timeB / bracket.len, units)}</span>
        </div>
        <div className="stretch-total verdict">
          <span className="stretch-num"><DiffMark diff={d} level="Level" /></span>
          <span className="stretch-meta">{verdict}</span>
        </div>
      </div>
    </div>
  );
}

/** Shown under the km rows, so the rows never shift while a bracket is being dragged. */
export function StretchPairs({ cols, bracket, stretch }: Omit<Props, 'units' | 'ref'>) {
  return (
    <div className="stretch-pairs">
      <p className="stretch-range">Bracket against bracket, km by km</p>
      <ol aria-label="Each km in yellow's bracket against the km in the same place in blue's bracket">
        {stretch.pairs.map((p, i) => (
          <li key={p.a.startM}>
            <span className="pair-km">{cellLabel(cols.a, bracket.a + i)}</span>
            <span className={p.a.time < p.b.time ? 'pair-time faster-a' : 'pair-time'}>{fmtTime(p.a.time)}</span>
            <span className="pair-diff"><DiffMark diff={shownDiff(p.a.time, p.b.time)} /></span>
            <span className={p.b.time < p.a.time ? 'pair-time faster-b' : 'pair-time'}>{fmtTime(p.b.time)}</span>
            <span className="pair-km">{cellLabel(cols.b, bracket.b + i)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * The same numbers in a small box, shown while the summary is scrolled out of sight.
 * Hidden from screen readers: the summary above already announces every change.
 */
export function StretchFloat({ cols, bracket, stretch }: Omit<Props, 'units' | 'ref'>) {
  const rangeA = rangeLabel(cols.a, bracket.a, bracket.len);
  const rangeB = rangeLabel(cols.b, bracket.b, bracket.len);
  return (
    <div className="stretch-float" aria-hidden="true">
      <span className="float-range">{rangeA === rangeB ? rangeA : `${rangeA} / ${rangeB}`}</span>
      <span className="float-num"><span className="key-dot a" />{fmtTime(stretch.timeA)}</span>
      <span className="float-num"><span className="key-dot b" />{fmtTime(stretch.timeB)}</span>
      <span className="float-num float-diff"><DiffMark diff={shownDiff(stretch.timeA, stretch.timeB)} level="Level" /></span>
    </div>
  );
}
