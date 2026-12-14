import type { KmRow } from '@/core/compare';
import { fmtTime } from '@/core/format';
import { DiffMark } from './DiffMark';

interface Props {
  rows: KmRow[];
  labelA: string;
  labelB: string;
}

/** Km by km. The faster time is filled in its run's colour; the difference carries an arrow so colour is never the only signal. */
export function SplitTable({ rows, labelA, labelB }: Props) {
  return (
    <div className="panel table-panel">
      <p className="split-key">
        <span className="key-dot a" aria-hidden="true" /> Yellow is <b>{labelA}</b>.{' '}
        <span className="key-dot b" aria-hidden="true" /> Blue is <b>{labelB}</b>.{' '}
        The faster time in each km is filled in, and the difference is yellow against blue.
      </p>
      <table className="split-table">
        <thead>
          <tr><th scope="col">Km</th><th scope="col">Yellow</th><th scope="col">Blue</th><th scope="col">Difference</th></tr>
        </thead>
        <tbody>
          {rows.map(k => (
            <tr key={k.km}>
              <th scope="row">{k.km}{k.partial !== null && <span className="faint"> ({k.partial} m)</span>}</th>
              <td className={k.a < k.b ? 'faster-a' : ''}>{fmtTime(k.a)}</td>
              <td className={k.b < k.a ? 'faster-b' : ''}>{fmtTime(k.b)}</td>
              <td><DiffMark diff={k.diff} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
