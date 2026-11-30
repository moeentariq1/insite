'use client';
// Magnetic buttons (.magnetic) lean towards the pointer. One delegated listener.
// Fine pointers only; nothing happens on touch screens or with reduced motion.
import { useEffect } from 'react';

const MAGNET_X = 6;
const MAGNET_Y = 5;

export function usePointerEffects(): void {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let lastMagnet: HTMLElement | null = null;

    const onMove = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      const magnet = target?.closest<HTMLElement>('.magnetic') ?? null;
      if (lastMagnet && lastMagnet !== magnet) lastMagnet.style.transform = '';
      if (magnet) {
        const r = magnet.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        magnet.style.transform = `translate(${(dx * MAGNET_X).toFixed(1)}px, ${(dy * MAGNET_Y).toFixed(1)}px)`;
      }
      lastMagnet = magnet;
    };
    const onLeave = () => {
      if (lastMagnet) lastMagnet.style.transform = '';
      lastMagnet = null;
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      document.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);
}
