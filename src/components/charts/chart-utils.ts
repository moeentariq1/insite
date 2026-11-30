'use client';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export type Scale = (v: number) => number;

export function linear(d0: number, d1: number, r0: number, r1: number): Scale {
  const span = d1 - d0 || 1;
  return v => r0 + ((v - d0) / span) * (r1 - r0);
}

/** Width of the element in CSS pixels, so SVG text renders at its real size. */
export function useWidth<T extends HTMLElement>(fallback = 640): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(Math.max(280, Math.round(el.clientWidth)));
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Draws a path in from start to end once, unless the runner prefers reduced motion. */
export function useDrawIn(ref: RefObject<SVGPathElement | null>, deps: readonly unknown[], ms = 1200) {
  useEffect(() => {
    const path = ref.current;
    if (!path || prefersReducedMotion()) return;
    const len = path.getTotalLength();
    const anim = path.animate(
      [{ strokeDasharray: `${len}`, strokeDashoffset: len }, { strokeDasharray: `${len}`, strokeDashoffset: 0 }],
      { duration: ms, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    return () => anim.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- redraw only when the data changes
  }, deps);
}

/** Nearest index in `xs` to `x`. */
export function nearestIndex(xs: readonly number[], x: number): number {
  let best = 0, bestD = Infinity;
  xs.forEach((v, i) => { const d = Math.abs(v - x); if (d < bestD) { bestD = d; best = i; } });
  return best;
}
