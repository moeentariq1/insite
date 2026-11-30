'use client';
// Every attempt as a dot, the best-so-far as a step line. Faster is higher.
import { useRef, useState, type MouseEvent } from 'react';
import type { ProgressionPoint } from '@/core/rankings';
import { fmtDate, fmtTime } from '@/core/format';
import { linear, nearestIndex, useDrawIn, useWidth } from './chart-utils';

const H = 240;
const PAD = { l: 50, r: 14, t: 16, b: 28 };

interface Props {
  points: ProgressionPoint[];
  onPick?(point: ProgressionPoint): void;
}

export function ProgressionChart({ points, onPick }: Props) {
  const [wrap, W] = useWidth<HTMLDivElement>();
  const stepRef = useRef<SVGPathElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  useDrawIn(stepRef, [points, W], 1400);
  if (!points.length) return null;

  const xsRaw = points.map(p => p.date.getTime());
  const ys = points.map(p => p.time);
  const yMin = Math.min(...ys), yMax = Math.max(...ys), pad = (yMax - yMin) * 0.08 || 10;
  const x = linear(Math.min(...xsRaw), Math.max(...xsRaw), PAD.l, W - PAD.r);
  const y = linear(yMin - pad, yMax + pad, PAD.t, H - PAD.b);
  const xs = xsRaw.map(x);

  let step = '';
  points.forEach((p, i) => { step += i ? ` H${xs[i].toFixed(1)} V${y(p.bestSoFar).toFixed(1)}` : `M${xs[i].toFixed(1)} ${y(p.bestSoFar).toFixed(1)}`; });

  const months: Date[] = [];
  const first = points[0].date, last = points[points.length - 1].date;
  for (let d = new Date(first.getFullYear(), first.getMonth() + 1, 1); d <= last; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(d);
  const tickEvery = Math.ceil(months.length / Math.max(1, Math.floor(W / 70)));

  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return nearestIndex(xs, ((e.clientX - r.left) / r.width) * W);
  };
  const hx = hover !== null ? xs[hover] : null;
  const h = hover !== null ? points[hover] : null;

  return (
    <div className="chart-wrap" ref={wrap}>
      <svg
        className="chart prog" viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label={`${points.length} attempts. Best ${fmtTime(Math.min(...ys))}. Faster is higher.`}
        onPointerMove={e => setHover(pick(e))} onPointerLeave={() => setHover(null)}
        onClick={e => { const i = pick(e); onPick?.(points[i]); }}
      >
        {[...new Set([yMin, (yMin + yMax) / 2, yMax])].map(t => (
          <g key={t}>
            <line className="grid" x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} />
            <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end">{fmtTime(t)}</text>
          </g>
        ))}
        {months.filter((_, i) => i % tickEvery === 0).map(m => (
          <text key={m.getTime()} x={x(m.getTime())} y={H - 8}>{fmtDate(m, { month: 'short' })}</text>
        ))}
        <path ref={stepRef} className="step" d={step} />
        {points.map((p, i) => (
          <circle
            key={p.run.id} className={`dot drop ${i % 2 ? 'r' : 'l'} ${p.isBest ? 'best' : ''}`}
            style={{ '--i': Math.min(i, 40) }} cx={xs[i]} cy={y(p.time)} r={p.isBest ? 5.5 : 4}
          />
        ))}
        {h && hx !== null && <line className="xhair" style={{ opacity: 0.35 }} x1={hx} x2={hx} y1={PAD.t} y2={H - PAD.b} />}
      </svg>
      {h && hx !== null && (
        <div className="chart-tip" data-show="" role="status" style={{ left: `${(hx / W) * 100}%`, top: `${(y(h.time) / H) * 100}%` }}>
          {fmtTime(h.time)} <span style={{ opacity: 0.7 }}>· {fmtDate(h.date)}{h.isBest ? ' · new best' : ''}</span>
        </div>
      )}
    </div>
  );
}
