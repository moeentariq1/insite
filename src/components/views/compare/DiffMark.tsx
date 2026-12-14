import { fmtSecs } from '@/core/format';

/** Seconds yellow gained on blue, from the two times as they are shown (whole seconds). */
export function shownDiff(a: number, b: number): number {
  return Math.round(b) - Math.round(a);
}

/** A difference of yellow against blue, with an arrow and hidden words so colour is never the only signal. */
export function DiffMark({ diff, level = '' }: { diff: number; level?: string }) {
  const d = Math.round(diff);
  if (d === 0) return level ? <span>{level}</span> : <span>{fmtSecs(0)}</span>;
  return (
    <span className={d > 0 ? 'diff-up' : 'diff-down'}>
      <span aria-hidden="true">{d > 0 ? '▲ ' : '▼ '}</span>
      <span className="sr">{d > 0 ? 'Yellow gained ' : 'Yellow lost '}</span>
      {fmtSecs(d)}
    </span>
  );
}
