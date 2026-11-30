'use client';
// A pictogram runner driven by a run-cycle table, plus the 8-frame contact sheet under it.
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../charts/chart-utils';

type Pt = readonly [number, number];
const FRAMES = 8;

function pose(phase: number) {
  const s = Math.sin(phase * Math.PI * 2), c = Math.cos(phase * Math.PI * 2);
  const hip: Pt = [60, 62 - Math.abs(c) * 3];
  const shoulder: Pt = [66, 34 - Math.abs(c) * 3];
  const leg = (sgn: number): [Pt, Pt] => {
    const thigh = 0.55 * sgn * s;
    const knee: Pt = [hip[0] + Math.sin(thigh) * 24, hip[1] + Math.cos(thigh) * 24];
    // The knee folds while the leg swings forward; the planted leg stays long and pushes back.
    const shin = thigh - (0.25 + Math.max(0, sgn * c) * 1.5);
    return [knee, [knee[0] + Math.sin(shin) * 24, knee[1] + Math.cos(shin) * 24]];
  };
  const arm = (sgn: number): [Pt, Pt] => {
    const up = -0.7 * sgn * s;
    const elbow: Pt = [shoulder[0] + Math.sin(up) * 18, shoulder[1] + Math.cos(up) * 18];
    const fore = up + 1.5;
    return [elbow, [elbow[0] + Math.sin(fore) * 16, elbow[1] + Math.cos(fore) * 16]];
  };
  return { hip, shoulder, l1: leg(1), l2: leg(-1), a1: arm(1), a2: arm(-1) };
}

function Seg({ a, b }: { a: Pt; b: Pt }) {
  return <line x1={a[0].toFixed(1)} y1={a[1].toFixed(1)} x2={b[0].toFixed(1)} y2={b[1].toFixed(1)} />;
}

/** The figure's lines in a 120 x 120 box, for placing inside another SVG scene. */
export function RunnerPose({ phase }: { phase: number }) {
  const f = pose(phase);
  return (
    <>
      <Seg a={f.shoulder} b={f.a2[0]} /><Seg a={f.a2[0]} b={f.a2[1]} />
      <Seg a={f.hip} b={f.l2[0]} /><Seg a={f.l2[0]} b={f.l2[1]} />
      <Seg a={f.shoulder} b={f.hip} />
      <Seg a={f.hip} b={f.l1[0]} /><Seg a={f.l1[0]} b={f.l1[1]} />
      <Seg a={f.shoulder} b={f.a1[0]} /><Seg a={f.a1[0]} b={f.a1[1]} />
      <circle cx={f.shoulder[0] + 5} cy={f.shoulder[1] - 14} r={9} />
    </>
  );
}

export function RunnerFigure({ phase, className = 'runner' }: { phase: number; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
      <RunnerPose phase={phase} />
    </svg>
  );
}

/** Running figure whose cadence follows `speed` (0..1). Holds one frame under reduced motion. */
export function Runner({ speed = 0.5, showFrames = true }: { speed?: number; showFrames?: boolean }) {
  const [phase, setPhase] = useState(0.2);
  // Speed is read through a ref, so a new progress value changes cadence without restarting the stride.
  const speedRef = useRef(speed);
  useEffect(() => { speedRef.current = speed; }, [speed]);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let raf = 0, last = performance.now(), p = 0.2;
    const tick = (t: number) => {
      p = (p + ((t - last) / 1000) * (0.7 + speedRef.current * 1.4)) % 1;
      last = t;
      setPhase(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const frame = Math.floor(phase * FRAMES);
  return (
    <div className="runner-wrap">
      <RunnerFigure phase={phase} />
      {showFrames && (
        <div className="frames" aria-hidden="true">
          {Array.from({ length: FRAMES }, (_, i) => <RunnerFigure key={i} phase={i / FRAMES} className={i === frame ? 'on' : ''} />)}
        </div>
      )}
    </div>
  );
}
