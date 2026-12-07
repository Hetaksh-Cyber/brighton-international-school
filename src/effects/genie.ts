/**
 * Genie scroll (Home Brighton Difference & Curriculum stage pages).
 * Combines bottom-up Genie entry with real-time scroll-velocity macOS Genie pinching:
 * as you scroll, cards dynamically pinch toward their trailing edge and curve in 3D,
 * then snap back smoothly with spring damping the moment you stop scrolling.
 */
import type { Mount } from './types';
import { clamp, loopWhileVisible, smooth } from './util';

export const mount: Mount = (el, { lite }) => {
  const targets =
    el.matches('[data-genie]') || !el.querySelector('[data-genie]')
      ? [el]
      : [...el.querySelectorAll<HTMLElement>('[data-genie]')];
  for (const t of targets) t.classList.add('fx-genie');

  let prevScroll = window.scrollY;
  let scrollVel = 0;
  let springPos = 0;
  let springVel = 0;

  const stop = loopWhileVisible(el, (dt) => {
    const curY = window.scrollY;
    const rawVy = (curY - prevScroll) / Math.max(0.008, dt);
    prevScroll = curY;

    const targetVy = clamp(rawVy / 1600, -1, 1);
    scrollVel += (targetVy - scrollVel) * Math.min(1, dt * 16);

    // Damped spring toward current scroll velocity so stopping snaps back crisply
    const force = (scrollVel - springPos) * 145 - springVel * 14;
    springVel += force * dt;
    springPos += springVel * dt;
    if (Math.abs(scrollVel) < 0.003 && Math.abs(springPos) < 0.003 && Math.abs(springVel) < 0.01) {
      springPos = 0;
      springVel = 0;
    }

    const vh = window.innerHeight;
    const mag = Math.abs(springPos) * (lite ? 0.55 : 1);
    const dir = springPos >= 0 ? 1 : -1;

    for (const t of targets) {
      const r = t.getBoundingClientRect();
      const enter = smooth(clamp((vh - r.top) / (Math.min(r.height, vh) * 0.65 + vh * 0.14)));

      if (enter >= 0.999 && mag < 0.004) {
        if (t.style.clipPath) t.style.removeProperty('clip-path');
        if (t.style.transform) t.style.removeProperty('transform');
        if (t.style.transformOrigin) t.style.removeProperty('transform-origin');
        if (t.style.opacity) t.style.removeProperty('opacity');
        continue;
      }

      const entryPinch = (1 - enter) * 42;
      const entryTop = (1 - enter) * 6;
      const velPinch = mag * 22;

      const topPinch = dir > 0 ? entryTop : Math.max(entryTop, velPinch);
      const botPinch = dir > 0 ? Math.max(entryPinch, velPinch) : entryPinch;

      t.style.transformOrigin = dir > 0 ? '50% 100%' : '50% 0%';
      t.style.clipPath = `polygon(${topPinch.toFixed(2)}% 0%, ${(100 - topPinch).toFixed(2)}% 0%, ${(100 - botPinch).toFixed(2)}% 100%, ${botPinch.toFixed(2)}% 100%)`;
      const tilt = (springPos * 9).toFixed(2);
      const stretchY = (0.88 + enter * 0.12 + mag * 0.06).toFixed(3);
      const scaleX = (1 - mag * 0.04).toFixed(3);
      const ty = ((1 - enter) * 56).toFixed(1);
      t.style.transform = `perspective(900px) translate3d(0, ${ty}px, 0) rotateX(${tilt}deg) scale(${scaleX}, ${stretchY})`;
      t.style.opacity = enter >= 0.99 ? '' : String(clamp(enter * 1.65));
    }
  });

  return () => {
    stop();
    for (const t of targets) {
      t.classList.remove('fx-genie');
      t.style.removeProperty('clip-path');
      t.style.removeProperty('transform');
      t.style.removeProperty('transform-origin');
      t.style.removeProperty('opacity');
    }
  };
};
