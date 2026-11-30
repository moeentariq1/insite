'use client';
import { useRef } from 'react';
import type { ProgressionPoint } from '@/core/rankings';
import { linear, useDrawIn } from './chart-utils';

/** Best-so-far over time, small enough for a results board row. Steps up with each new best; the yellow dot is the best now. */
export function Sparkline({ points }: { points: ProgressionPoint[] }) {
  const ref = useRef<SVGPathElement>(null);
  useDrawIn(ref, [points], 1000);
  if (points.length < 2) return <svg className="board-spark" viewBox="0 0 96 40" aria-hidden="true" />;
  const xs = points.map(p => p.date.getTime()), ys = points.map(p => p.bestSoFar);
  // Inset so the end dot (radius 4, plus its outline) is never clipped at the edge.
  const x = linear(Math.min(...xs), Math.max(...xs), 4, 89);
  const y = linear(Math.min(...ys), Math.max(...ys), 7, 33);
  let d = '';
  points.forEach((p, i) => { d += i ? ` H${x(xs[i]).toFixed(1)} V${y(p.bestSoFar).toFixed(1)}` : `M${x(xs[i]).toFixed(1)} ${y(p.bestSoFar).toFixed(1)}`; });
  const last = points[points.length - 1];
  return (
    <svg className="board-spark" viewBox="0 0 96 40" aria-hidden="true">
      <path ref={ref} d={d} fill="none" stroke="var(--ink)" strokeWidth={2.5} strokeLinejoin="round" />
      <circle cx={x(last.date.getTime())} cy={y(last.bestSoFar)} r={4} fill="var(--you)" stroke="var(--ink)" strokeWidth={2} />
    </svg>
  );
}
