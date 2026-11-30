'use client';
// Pace lights: a travelling strip and a progress strip, plus the rolling-number and photo-finish effects.
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../charts/chart-utils';

export function Leds({ count = 14, progress }: { count?: number; progress?: number }) {
  const on = progress === undefined ? -1 : Math.round(progress * count);
  return (
    <span className={`leds ${progress === undefined ? '' : 'progress'}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={i < on ? 'on' : undefined} style={{ '--i': i }} />
      ))}
    </span>
  );
}

/** Race-clock digits that roll into place once on mount. Screen readers get the plain value. */
export function RollNumber({ value, className = '' }: { value: string; className?: string }) {
  const [rolled, setRolled] = useState(false);
  const [animate] = useState(() => !prefersReducedMotion());
  useEffect(() => {
    if (!animate) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setRolled(true)));
    return () => cancelAnimationFrame(id);
  }, [animate]);
  if (!animate) return <span className={`num ${className}`}>{value}</span>;
  return (
    <span className={`num roll ${className}`}>
      <span className="sr">{value}</span>
      {[...value].map((ch, i) => /\d/.test(ch) ? (
        <span className="d" key={i} aria-hidden="true">
          <span style={{ transform: rolled ? `translateY(-${10 + Number(ch)}em)` : 'none', transitionDelay: `${i * 45}ms` }}>
            {Array.from({ length: 11 + Number(ch) }, (_, k) => <b key={k}>{k % 10}</b>)}
          </span>
        </span>
      ) : <span className="d" key={i} aria-hidden="true">{ch}</span>)}
    </span>
  );
}

/** Adds the photo-finish scan to its child block once, after mount. */
export function usePhotoFinish<T extends HTMLElement>(delayMs = 250) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const id = window.setTimeout(() => ref.current?.classList.add('run'), delayMs);
    return () => window.clearTimeout(id);
  }, [delayMs]);
  return ref;
}
