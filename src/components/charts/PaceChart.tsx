'use client';
// Pace over the run (smoothed over 250 m) on top of km bars. Faster is higher.
import { useRef } from 'react';
import type { Run, Units } from '@/core/types';
import type { Split } from '@/core/track';
import { TRACK_STEP_M } from '@/core/track';
import { fmtPace } from '@/core/format';
import { linear, useDrawIn, useWidth } from './chart-utils';

const H = 200;
const PAD = { l: 58, r: 10, t: 12, b: 26 };
const SMOOTH_POINTS = 25;

export function PaceChart({ run, splits, units }: { run: Run; splits: Split[]; units: Units }) {
  const [wrap, W] = useWidth<HTMLDivElement>();
  const lineRef = useRef<SVGPathElement>(null);
  useDrawIn(lineRef, [run.id, W], 1200);
  const t = run.track;
  if (!t || t.length <= SMOOTH_POINTS) return null;

  const pts: { m: number; pace: number }[] = [];
  for (let i = SMOOTH_POINTS; i < t.length; i += 5) {
    pts.push({ m: i * TRACK_STEP_M, pace: (t[i] - t[i - SMOOTH_POINTS]) * (1000 / (SMOOTH_POINTS * TRACK_STEP_M)) });
  }
  const sorted = pts.map(p => p.pace).sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length * 0.03)] * 0.96;
  const hi = sorted[Math.floor(sorted.length * 0.97)] * 1.04;
  const x = linear(0, run.distM, PAD.l, W - PAD.r);
  const y = linear(lo, hi, PAD.t, H - PAD.b);
  const clamp = (v: number) => Math.min(H - PAD.b, Math.max(PAD.t, v));
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.m).toFixed(1)} ${clamp(y(p.pace)).toFixed(1)}`).join(' ');

  return (
    <div ref={wrap}>
      <svg className="chart pace-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Pace over the run, faster is higher">
        {splits.map(s => {
          const x0 = x((s.km - 1) * 1000), x1 = x((s.km - 1) * 1000 + s.lenM);
          const yy = clamp(y(s.time / (s.lenM / 1000)));
          return (
            <g key={s.km}>
              <rect className="bar-km" x={x0 + 2} width={Math.max(0, x1 - x0 - 4)} y={yy} height={H - PAD.b - yy} rx={2} />
              {x1 - x0 > 14 && <text x={(x0 + x1) / 2} y={H - 8} textAnchor="middle">{s.km}</text>}
            </g>
          );
        })}
        {[lo, (lo + hi) / 2, hi].map(v => (
          <text key={v} x={PAD.l - 8} y={y(v) + 4} textAnchor="end">{fmtPace(v, units).split('/')[0]}</text>
        ))}
        <path ref={lineRef} className="pace-line" d={d} />
      </svg>
    </div>
  );
}
