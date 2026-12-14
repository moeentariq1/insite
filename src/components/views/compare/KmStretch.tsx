'use client';
// Km by km for two runs, with a bracket beside each run's column. The bracket picks whole km:
// one bracket covers the same km of both runs, or each run gets its own (first 5 km against last 5 km).
import { useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  cellLabel, defaultBracket, dragBracket, kmColumn, linkBracket, rangeLabel, rowPads, stretchOf,
  type Bracket as BracketState, type Grip, type KmColumn, type Side,
} from '@/core/stretch';
import type { KmRow } from '@/core/compare';
import { fmtTime } from '@/core/format';
import type { Track, Units } from '@/core/types';
import { Segmented } from '@/components/ui/Controls';
import { readHintClosed, writeHintClosed } from '@/lib/data/local-state';
import { Bracket } from './Bracket';
import { BracketHint } from './BracketHint';
import { DiffMark, shownDiff } from './DiffMark';
import { SplitTable } from './SplitTable';
import { StretchFloat, StretchPairs, StretchSummary } from './StretchSummary';
import { useFloatingStats } from './useFloatingStats';

/** Must match --row-h in the stylesheet: the bracket is placed in whole rows. */
const ROW_H = 44;
const KM_M = 1000;
const HINT_NAME = 'bracket';

type Mode = 'one' | 'each';
const MODES = [['one', 'One bracket'], ['each', 'One each']] as const;
const WHO: Record<Side, string> = { a: 'Yellow', b: 'Blue' };

interface Props {
  trackA: Track;
  trackB: Track;
  /** Where the compared stretch starts in each run, in metres. */
  originA: number;
  originB: number;
  /** The distance being compared, or null for whole runs. */
  distM: number | null;
  /** The plain table, shown when neither run has a whole km to bracket. */
  fallbackRows: KmRow[];
  labelA: string;
  labelB: string;
  units: Units;
  heading: 'h2' | 'h3';
}

interface CellProps {
  col: KmColumn;
  index: number;
  side: Side;
  inBracket: boolean;
  faster: boolean;
}

/** One run's half of a row: the km's name and its time (mirrored for the right-hand run). */
function SideCells({ col, index, side, inBracket, faster }: CellProps) {
  const cell = col.cells[index];
  const isTail = index === col.cells.length && col.tail !== null;
  if (!cell && !isTail) return <><span role="cell" /><span role="cell" /></>;
  const state = isTail ? 'tail' : inBracket ? 'in' : 'out';
  const name = (
    <span role="cell" className={`st-km ${side} ${state}`} key="km">
      {cell ? cellLabel(col, index) : <span className="st-tail-len">{col.tail?.lenM} m</span>}
    </span>
  );
  const time = (
    <span role="cell" className={`st-time ${side} ${state}${faster ? ` faster-${side}` : ''}`} key="time">
      {fmtTime(cell ? cell.time : col.tail?.time ?? null)}
    </span>
  );
  return side === 'a' ? <>{name}{time}</> : <>{time}{name}</>;
}

export function KmStretch({ trackA, trackB, originA, originB, distM, fallbackRows, labelA, labelB, units, heading: Heading }: Props) {
  const cols = useMemo(() => ({ a: kmColumn(trackA, originA), b: kmColumn(trackB, originB) }), [trackA, trackB, originA, originB]);
  const [mode, setMode] = useState<Mode>('one');
  const [bracket, setBracket] = useState<BracketState | null>(() => defaultBracket(cols, distM === null ? null : distM / KM_M));
  // Where the bracket was when the current drag started: a drag is measured from there, so it never drifts from the pointer.
  const [grabbed, setGrabbed] = useState<BracketState | null>(null);

  const panel = useRef<HTMLDivElement>(null), summary = useRef<HTMLDivElement>(null), rows = useRef<HTMLDivElement>(null);
  const padA = rowPads(cols).a;
  const float = useFloatingStats({ panel, summary, rows }, (bracket?.a ?? 0) + padA, bracket?.len ?? 0, ROW_H);

  // The how-to tip shows until the runner closes it once; this component only renders in the browser.
  const [hintOpen, setHintOpen] = useState(() => !readHintClosed(HINT_NAME));
  const closeHint = () => { writeHintClosed(HINT_NAME); setHintOpen(false); };

  if (!bracket) {
    return (
      <section aria-label="Km by km">
        <div className="section-head"><Heading>Km by km</Heading></div>
        <SplitTable rows={fallbackRows} labelA={labelA} labelB={labelB} />
      </section>
    );
  }

  const linked = mode === 'one';
  const pad = rowPads(cols);
  const stretch = stretchOf(cols, bracket);
  const rowsOf = (side: Side) => pad[side] + cols[side].cells.length + (cols[side].tail ? 1 : 0);
  const rowCount = Math.max(rowsOf('a'), rowsOf('b'));
  const inBracket = (side: Side, index: number) => index >= bracket[side] && index < bracket[side] + bracket.len;

  const changeMode = (next: Mode) => {
    setMode(next);
    if (next === 'one') setBracket(linkBracket(cols, bracket));
  };
  const moveTo = (next: BracketState) => {
    setBracket(prev => (prev && prev.a === next.a && prev.b === next.b && prev.len === next.len ? prev : next));
  };
  const bracketProps = (side: Side) => ({
    side,
    who: linked ? 'Both runs' : WHO[side],
    row: bracket[side] + pad[side],
    len: bracket.len,
    rowH: ROW_H,
    range: rangeLabel(cols[side], bracket[side], bracket.len),
    onGrab: () => setGrabbed(bracket),
    onDrag: (grip: Grip, rows: number) => moveTo(dragBracket(cols, grabbed ?? bracket, side, grip, rows, linked)),
    onNudge: (grip: Grip, rows: number) => moveTo(dragBracket(cols, bracket, side, grip, rows, linked)),
  });

  return (
    <section aria-label="Km by km" className="stretch">
      <div className="section-head">
        <Heading>Km by km</Heading>
        <Segmented label="How many brackets" options={MODES} value={mode} onChange={changeMode} />
      </div>
      <div className="panel stretch-panel" ref={panel}>
        <StretchSummary ref={summary} cols={cols} bracket={bracket} stretch={stretch} units={units} />
        <div className="stretch-float-anchor" style={{ top: float.stickTop }}>
          {float.show && <div className="stretch-float-place" style={{ '--side-y': `${float.sideTop}px` } as CSSProperties}><StretchFloat cols={cols} bracket={bracket} stretch={stretch} /></div>}
        </div>
        <div className={`st ${mode}`} role="table" aria-label="Km by km, yellow against blue">
          <div className="st-row st-head" role="row">
            <span role="columnheader">Km</span>
            <span role="columnheader"><span className="key-dot a" aria-hidden="true" />Yellow</span>
            <span role="columnheader">{linked ? 'Difference' : ''}</span>
            <span role="columnheader"><span className="key-dot b" aria-hidden="true" />Blue</span>
            <span role="columnheader">Km</span>
          </div>
          <div className="st-body" ref={rows} style={{ height: rowCount * ROW_H }}>
            {Array.from({ length: rowCount }, (_, r) => {
              const ia = r - pad.a, ib = r - pad.b;
              const ca = cols.a.cells[ia], cb = cols.b.cells[ib];
              const paired = linked && ca !== undefined && cb !== undefined;
              return (
                <div className="st-row" role="row" key={r}>
                  <SideCells col={cols.a} index={ia} side="a" inBracket={inBracket('a', ia)} faster={paired && ca.time < cb.time} />
                  <span role="cell" className={`st-diff ${inBracket('a', ia) ? 'in' : 'out'}`}>
                    {paired && <DiffMark diff={shownDiff(ca.time, cb.time)} />}
                  </span>
                  <SideCells col={cols.b} index={ib} side="b" inBracket={inBracket('b', ib)} faster={paired && cb.time < ca.time} />
                </div>
              );
            })}
            {hintOpen && (
              <BracketHint
                row={bracket.a + pad.a} len={bracket.len} rowCount={rowCount} rowH={ROW_H} linked={linked}
                labelA={labelA} labelB={labelB} onClose={closeHint}
              />
            )}
            <Bracket {...bracketProps('a')} />
            <Bracket {...bracketProps('b')} mirror={linked} />
          </div>
        </div>
        {!linked && <StretchPairs cols={cols} bracket={bracket} stretch={stretch} />}
      </div>
    </section>
  );
}
