'use client';
// A one-time tip that comes out of the bracket and says how to use it. Closing it is remembered on this device.
import { Icon } from '@/components/ui/Icon';

/** Rows the tip needs free beside the bracket before it sits outside it. */
const ROWS_NEEDED = 3;

export type HintPlace = 'below' | 'above' | 'inside';

/** Under the bracket when there are rows to spare there, else above it, else over its last rows. */
export function hintPlace(row: number, len: number, rowCount: number): HintPlace {
  if (rowCount - (row + len) >= ROWS_NEEDED) return 'below';
  return row >= ROWS_NEEDED ? 'above' : 'inside';
}

interface Props {
  /** Where the bracket is in the rows, each `rowH` tall. */
  row: number;
  len: number;
  rowCount: number;
  rowH: number;
  /** One bracket for both runs, or one each. */
  linked: boolean;
  labelA: string;
  labelB: string;
  onClose(): void;
}

export function BracketHint({ row, len, rowCount, rowH, linked, labelA, labelB, onClose }: Props) {
  const place = hintPlace(row, len, rowCount);
  const edge = place === 'above' ? row * rowH : (row + len) * rowH;
  return (
    <div className={`bracket-hint ${place}`} style={{ top: edge }} role="note">
      <p>
        <b>Drag {linked ? 'the bracket' : 'a bracket'} to slide it.</b> Drag either end to cover more or fewer km.
        {' '}Yellow is {labelA}, blue is {labelB}.
      </p>
      <button type="button" className="bracket-hint-close" aria-label="Close this tip" onClick={onClose}><Icon name="x" size={16} /></button>
    </div>
  );
}
