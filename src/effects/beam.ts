/**
 * Prism beam (Prism page). A beam of white light enters a prism and leaves as a spectrum; the beam tilts
 * with the pointer, and the spectrum fans with it. At rest it sways gently.
 */
import type { Mount } from './types';
import { loopWhileVisible } from './util';

export const mount: Mount = (el) => {
  const svg = el.querySelector<SVGSVGElement>('[data-beam]');
  if (!svg) return;
  let target = 0;
  let angle = 0;
  let lastMove = 0;
  const onMove = (e: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    target = ((e.clientY - r.top) / r.height - 0.5) * 18;
    lastMove = performance.now();
  };
  el.addEventListener('pointermove', onMove, { passive: true });
  el.classList.add('fx-beam-on');
  const stop = loopWhileVisible(el, (dt, now) => {
    const goal = now - lastMove < 3000 ? target : Math.sin(now / 1800) * 5;
    angle += (goal - angle) * Math.min(1, dt * 4);
    svg.style.setProperty('--beam', `${angle.toFixed(2)}deg`);
    svg.style.setProperty('--fan', `${(1 + Math.abs(angle) / 30).toFixed(3)}`);
  });
  return () => {
    stop();
    el.removeEventListener('pointermove', onMove);
    el.classList.remove('fx-beam-on');
  };
};
