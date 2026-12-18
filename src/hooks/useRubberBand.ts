import { useEffect, useRef, type RefObject } from 'react';
import { prefersReducedMotion } from '../lib/motion';

const MAX_PULL_PX = 22;
const RETURN_EASING = 'transform 220ms cubic-bezier(0.22, 1.35, 0.36, 1)';

function damp(delta: number): number {
  const sign = delta < 0 ? -1 : 1;
  const abs = Math.abs(delta);
  return sign * MAX_PULL_PX * (1 - Math.exp(-abs / 90));
}

/**
 * Efeito elástico (Rubber Banding) para contêineres com rolagem horizontal:
 * permite ultrapassar levemente o limite nas extremidades e retorna com mola suave.
 * Opera direto no `transform` (60fps, sem re-renders) e respeita `prefers-reduced-motion`.
 */
export function useHorizontalRubberBand<T extends HTMLElement>(externalRef?: RefObject<T | null>) {
  const internalRef = useRef<T | null>(null);
  const ref = externalRef ?? internalRef;

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;

    let offset = 0;
    let settleTimer: number | null = null;
    let touchStartX: number | null = null;
    let touchStartY: number | null = null;

    const applyPull = (next: number) => {
      if (prefersReducedMotion()) return;
      offset = next;
      el.style.transition = 'none';
      el.style.transform = next === 0 ? '' : `translate3d(${next.toFixed(1)}px, 0, 0)`;
    };

    const release = () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
      if (offset === 0) return;
      offset = 0;
      el.style.transition = RETURN_EASING;
      el.style.transform = 'translate3d(0, 0, 0)';
      settleTimer = window.setTimeout(() => {
        el.style.transition = '';
        el.style.transform = '';
      }, 230);
    };

    const onWheel = (e: WheelEvent) => {
      if (prefersReducedMotion()) return;
      const dx = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : 0;
      if (dx === 0) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 0) return;

      const atStart = el.scrollLeft <= 0 && dx < 0;
      const atEnd = el.scrollLeft >= maxScroll - 1 && dx > 0;
      if (!atStart && !atEnd) {
        if (offset !== 0) release();
        return;
      }

      if (settleTimer !== null) window.clearTimeout(settleTimer);
      const next = damp(offset - dx * 0.45);
      applyPull(next);
      settleTimer = window.setTimeout(release, 110);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (prefersReducedMotion() || touchStartX === null || touchStartY === null || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;
      if (Math.abs(dx) <= Math.abs(dy)) return;

      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 0) return;
      const atStart = el.scrollLeft <= 0 && dx > 0;
      const atEnd = el.scrollLeft >= maxScroll - 1 && dx < 0;
      if (atStart || atEnd) {
        applyPull(damp(dx * 0.5));
      }
    };

    const onTouchEnd = () => {
      touchStartX = null;
      touchStartY = null;
      release();
    };

    el.addEventListener('wheel', onWheel, { passive: true });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.style.transition = '';
      el.style.transform = '';
    };
  }, [ref]);

  return ref;
}
