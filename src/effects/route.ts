/**
 * Route drawing (Contact). The schematic route from Raipur to the campus draws itself when it comes into
 * view, then the stops appear in order. Without the effect the diagram is simply shown, fully drawn.
 */
import type { Mount } from './types';

export const mount: Mount = (el) => {
  const lines = [...el.querySelectorAll<SVGPathElement>('[data-route-line]')];
  if (lines.length === 0) return;
  for (const l of lines) {
    const len = l.getTotalLength();
    l.style.strokeDasharray = `${len} ${len}`;
    l.style.setProperty('--len', String(len));
  }
  el.classList.add('fx-route-on');
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        el.classList.add('is-drawn');
      }
    },
    { threshold: 0.35 },
  );
  io.observe(el);
  return () => {
    io.disconnect();
    el.classList.remove('fx-route-on', 'is-drawn');
    for (const l of lines) l.style.removeProperty('stroke-dasharray');
  };
};
