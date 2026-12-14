'use client';
// A square bracket beside the km rows. Drag the middle to slide it, drag an end to make it
// longer or shorter. It only ever moves in whole rows (one row is one km).
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { Grip, Side } from '@/core/stretch';

interface Props {
  side: Side;
  /** "Yellow", "Blue", or "Both" when the two brackets move as one. */
  who: string;
  /** First bracketed row and how many rows, counted from the top of the list. */
  row: number;
  len: number;
  rowH: number;
  /** What the bracket covers, read out to screen readers: "km 2 to 4". */
  range: string;
  /** The second bracket of a linked pair: it drags the same, but keyboard and screen readers use the first. */
  mirror?: boolean;
  /** Called once when a drag starts, so the drag is measured from where the bracket was. */
  onGrab(): void;
  onDrag(grip: Grip, rows: number): void;
  onNudge(grip: Grip, rows: number): void;
}

const GRIP_NAME: Record<Grip, string> = { body: 'bracket', start: 'bracket start', end: 'bracket end' };

interface HandleProps {
  grip: Grip;
  className: string;
  label: string;
  now: number;
  range: string;
  rowH: number;
  mirror: boolean;
  onGrab(): void;
  onDrag(grip: Grip, rows: number): void;
  onNudge(grip: Grip, rows: number): void;
}

/** One draggable part of the bracket. Also a slider for the keyboard: up and down arrows move it a km. */
function Handle({ grip, className, label, now, range, rowH, mirror, onGrab, onDrag, onNudge }: HandleProps) {
  const startY = useRef<number | null>(null);
  const release = () => { startY.current = null; };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    startY.current = e.clientY;
    onGrab();
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (startY.current !== null) onDrag(grip, Math.round((e.clientY - startY.current) / rowH));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    onNudge(grip, step);
  };

  return (
    <span
      className={className} role="slider" tabIndex={mirror ? -1 : 0} aria-hidden={mirror || undefined}
      aria-orientation="vertical" aria-label={label} aria-valuenow={now} aria-valuetext={range}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={release} onPointerCancel={release}
      onKeyDown={onKeyDown}
    />
  );
}

export function Bracket({ side, who, row, len, rowH, range, mirror = false, onGrab, onDrag, onNudge }: Props) {
  const shared = { range, rowH, mirror, onGrab, onDrag, onNudge };
  return (
    <div className={`bracket ${side}`} style={{ top: row * rowH, height: len * rowH }}>
      <span className="bracket-shape" aria-hidden="true" />
      <Handle grip="body" className="bracket-body" label={`${who} ${GRIP_NAME.body}`} now={row + 1} {...shared} />
      <Handle grip="start" className="bracket-end start" label={`${who} ${GRIP_NAME.start}`} now={row + 1} {...shared} />
      <Handle grip="end" className="bracket-end end" label={`${who} ${GRIP_NAME.end}`} now={row + len} {...shared} />
    </div>
  );
}
