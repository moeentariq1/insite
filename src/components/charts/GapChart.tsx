'use client';
// Seconds ahead (up) or behind (down) along the run, with two lights racing in a lane above.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Comparison } from '@/core/compare';
import { TRACK_STEP_M } from '@/core/track';
import { fmtAt, fmtSecs } from '@/core/format';
import type { Units } from '@/core/types';
import { linear, prefersReducedMotion, useWidth } from './chart-utils';

const H = 220;
const PAD = { l: 58, r: 14, t: 14, b: 28 };
const LANE_INSET = 14;
const MAX_PATH_POINTS = 400;
const STEPS_PER_KM = 1000 / TRACK_STEP_M;

interface Props {
  cmp: Comparison;
  /** Seconds since start for run A at each 10 m of the compared stretch, used to draw at A's pace. */
  aTimes: readonly number[];
  labelA: string;
  labelB: string;
  units: Units;
}

export function GapChart({ cmp, aTimes, labelA, labelB, units }: Props) {
  const [wrap, W] = useWidth<HTMLDivElement>();
  const lineRef = useRef<SVGPathElement>(null);
  const [scrub, setScrub] = useState<number>(cmp.gap.length - 1);
  const n = cmp.gap.length - 1;
  const lim = Math.max(10, ...cmp.gap.map(Math.abs)) * 1.15;
  const x = linear(0, n, PAD.l, W - PAD.r);
  const y = linear(lim, -lim, PAD.t, H - PAD.b);

  const every = Math.max(1, Math.floor(n / MAX_PATH_POINTS));
  let d = '';
  for (let i = 0; i <= n; i += every) d += `${i ? ' L' : 'M'}${x(i).toFixed(1)} ${y(cmp.gap[i]).toFixed(1)}`;
  d += ` L${x(n).toFixed(1)} ${y(cmp.gap[n]).toFixed(1)}`;
  const area = `${d} L${x(n).toFixed(1)} ${y(0)} L${x(0)} ${y(0)} Z`;
  const kms = Array.from({ length: Math.floor(cmp.lenM / 1000) }, (_, k) => k + 1);

  // Draw the line at run A's own pace: a fast km draws faster.
  useEffect(() => {
    const path = lineRef.current;
    if (!path || prefersReducedMotion() || aTimes.length < 2) return;
    const len = path.getTotalLength(), total = aTimes[aTimes.length - 1] - aTimes[0];
    if (!total) return;
    const frames = Array.from({ length: 11 }, (_, k) => {
      const i = Math.round((n * k) / 10);
      return { strokeDasharray: `${len}`, strokeDashoffset: len * (1 - k / 10), offset: (aTimes[Math.min(i, aTimes.length - 1)] - aTimes[0]) / total };
    });
    const anim = path.animate(frames, { duration: 1800, easing: 'linear' });
    return () => anim.cancel();
  }, [cmp, aTimes, n, W]);

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const vx = Math.min(W - PAD.r, Math.max(PAD.l, ((e.clientX - r.left) / r.width) * W));
    setScrub(Math.round(((vx - PAD.l) / (W - PAD.l - PAD.r)) * n));
  };

  // Where each light is in the lane at the moment run A reaches the scrubbed distance.
  const frac = n ? scrub / n : 1;
  const g = cmp.gap[scrub] ?? 0;
  const elapsedA = (aTimes[scrub] ?? 0) - (aTimes[0] ?? 0);
  const secPerM = scrub ? elapsedA / (scrub * TRACK_STEP_M) : 0;
  const bFrac = secPerM ? Math.max(0, Math.min(1, frac - g / secPerM / cmp.lenM)) : frac;
  const laneW = W - LANE_INSET * 2;
  const at = fmtAt(scrub * TRACK_STEP_M, units);

  return (
    <div ref={wrap}>
      <div className="lane" aria-hidden="true">
        <span className="light b" style={{ left: LANE_INSET + bFrac * laneW }} />
        <span className="light a" style={{ left: LANE_INSET + frac * laneW }} />
      </div>
      <p className="lane-readout">
        At {at}: {Math.round(g) === 0
          ? <><b>{labelA}</b> and <b>{labelB}</b> level</>
          : <><b>{labelA}</b> {fmtSecs(g)} {g > 0 ? 'ahead of' : 'behind'} <b>{labelB}</b></>}
      </p>
      <div className="chart-wrap">
        <svg
          className="chart gap" viewBox={`0 0 ${W} ${H}`} role="img"
          aria-label={`Gap along the run. Finished ${Math.abs(Math.round(cmp.total))} seconds ${cmp.total >= 0 ? 'ahead' : 'behind'}.`}
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setScrub(n)}
        >
          <defs>
            <clipPath id="gap-above"><rect x={0} y={0} width={W} height={y(0)} /></clipPath>
            <clipPath id="gap-below"><rect x={0} y={y(0)} width={W} height={H} /></clipPath>
          </defs>
          <path d={area} fill="var(--you)" clipPath="url(#gap-above)" opacity={0.55} />
          <path d={area} fill="var(--behind)" clipPath="url(#gap-below)" opacity={0.22} />
          {kms.map(k => (
            <g key={k}>
              <line className="grid" x1={x(k * STEPS_PER_KM)} x2={x(k * STEPS_PER_KM)} y1={PAD.t} y2={H - PAD.b} />
              <text x={x(k * STEPS_PER_KM)} y={H - 8} textAnchor="middle">{k} km</text>
            </g>
          ))}
          <line className="zero" x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} />
          <text x={PAD.l - 8} y={y(lim * 0.7) + 4} textAnchor="end">ahead</text>
          <text x={PAD.l - 8} y={y(-lim * 0.7) + 4} textAnchor="end">behind</text>
          <path ref={lineRef} className="gap-line" d={d} />
          <line className="xhair" style={{ opacity: scrub < n ? 0.45 : 0 }} x1={x(scrub)} x2={x(scrub)} y1={PAD.t} y2={H - PAD.b} />
        </svg>
      </div>
    </div>
  );
}
