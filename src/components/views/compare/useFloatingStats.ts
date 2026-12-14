'use client';
// Decides when the bracket's stats should float (the summary at the top of the panel has scrolled
// out of sight) and where: on a wide screen beside the bracket, on a phone pinned under the run pickers.
import { useEffect, useState, type RefObject } from 'react';

/** Rough height of the floating box, used to keep it inside the screen before it has been measured. */
const BOX_H = 132;
const EDGE = 8;
const GAP_BELOW_CHART = 12;
/** The box hides again once less than this much of the panel is left on screen. */
const MIN_PANEL_LEFT = 80;

export interface FloatingStats {
  show: boolean;
  /** Distance from the top of the screen to the bottom of the pinned run pickers. */
  stickTop: number;
  /** Top of the side box, measured from the top of the panel. */
  sideTop: number;
}

interface Refs {
  panel: RefObject<HTMLElement | null>;
  summary: RefObject<HTMLElement | null>;
  rows: RefObject<HTMLElement | null>;
}

const HIDDEN: FloatingStats = { show: false, stickTop: 0, sideTop: 0 };
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/** `row` and `len` say where the bracket is in the rows, each `rowH` tall. */
export function useFloatingStats({ panel, summary, rows }: Refs, row: number, len: number, rowH: number): FloatingStats {
  const [state, setState] = useState<FloatingStats>(HIDDEN);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const p = panel.current, s = summary.current, r = rows.current;
      if (!p || !s || !r) return;
      const scope = p.closest('.compare, .inline-compare');
      const line = scope?.querySelector('.run-picks')?.getBoundingClientRect().bottom ?? 0;
      const box = p.getBoundingClientRect();
      const show = s.getBoundingClientRect().bottom < line + EDGE / 2 && box.bottom > line + MIN_PANEL_LEFT;

      // Beside the part of the bracket that is on screen, never over the chart in the next column.
      const top = r.getBoundingClientRect().top + row * rowH, bottom = top + len * rowH;
      const seenTop = Math.max(top, line + EDGE), seenBottom = Math.min(bottom, window.innerHeight - EDGE);
      const centre = seenTop < seenBottom ? (seenTop + seenBottom) / 2 : (top + bottom) / 2;
      const chartBottom = p.closest('.compare-grid')?.firstElementChild?.getBoundingClientRect().bottom ?? 0;
      const boxTop = Math.max(
        clamp(centre - BOX_H / 2, line + EDGE, window.innerHeight - EDGE - BOX_H),
        chartBottom + GAP_BELOW_CHART,
      );
      const next: FloatingStats = { show, stickTop: Math.round(line), sideTop: Math.round(boxTop - box.top) };
      setState(prev => (prev.show === next.show && prev.stickTop === next.stickTop && prev.sideTop === next.sideTop ? prev : next));
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(measure); };
    queue();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => {
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [panel, summary, rows, row, len, rowH]);

  return state;
}
