/**
 * Spotlight (Lecture series). A soft warm light follows the pointer across the speaker cards, like a
 * stage light on the guest. Fine pointers only; on touch screens the cards are unchanged.
 */
import type { Mount } from './types';

export const mount: Mount = (el) => {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let raf = 0;
  let x = 0;
  let y = 0;
  const onMove = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    x = e.clientX - r.left;
    y = e.clientY - r.top;
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        el.style.setProperty('--sx', `${x}px`);
        el.style.setProperty('--sy', `${y}px`);
      });
  };
  el.addEventListener('pointermove', onMove, { passive: true });
  el.classList.add('fx-spot-on');
  return () => {
    el.removeEventListener('pointermove', onMove);
    if (raf) cancelAnimationFrame(raf);
    el.classList.remove('fx-spot-on');
  };
};
