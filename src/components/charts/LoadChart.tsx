'use client';
import { useRef } from 'react';
import type { LoadDay } from '@/core/trends';
import { fmtDate } from '@/core/format';
import { linear, useDrawIn, useWidth } from './chart-utils';

const H = 200;
const PAD = { l: 12, r: 12, t: 12, b: 26 };

/** Estimated fitness (solid) and fatigue (dashed) over the last 12 weeks. */
export function LoadChart({ days }: { days: LoadDay[] }) {
  const [wrap, W] = useWidth<HTMLDivElement>();
  const fitRef = useRef<SVGPathElement>(null);
  useDrawIn(fitRef, [days, W], 1400);
  if (days.length < 2) return null;
  const max = Math.max(1, ...days.map(s => Math.max(s.fitness, s.fatigue))) * 1.1;
  const x = linear(0, days.length - 1, PAD.l, W - PAD.r);
  const y = linear(0, max, H - PAD.b, PAD.t);
  const line = (k: 'fitness' | 'fatigue') => days.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(s[k]).toFixed(1)}`).join(' ');
  return (
    <div ref={wrap}>
      <svg className="chart load" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Estimated fitness and fatigue over 12 weeks">
        {days.map((s, i) => s.date.getDate() === 1 && (
          <g key={i}>
            <line className="grid" x1={x(i)} x2={x(i)} y1={PAD.t} y2={H - PAD.b} />
            <text x={x(i) + 4} y={H - 8}>{fmtDate(s.date, { month: 'short' })}</text>
          </g>
        ))}
        <path className="fat" d={line('fatigue')} />
        <path ref={fitRef} className="fit" d={line('fitness')} />
      </svg>
    </div>
  );
}
