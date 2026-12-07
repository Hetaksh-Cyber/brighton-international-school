/**
 * Clip-path thin-line to fullscreen reveal (Home opening stage).
 * On first visit, expands smoothly from a razor-thin glowing center slit to the full hero.
 * On repeat visits in the same session, sweeps a fast light beam without hiding the hero (zero flash).
 */
import type { Mount } from './types';

export const mount: Mount = (el, { lite }) => {
  const seen = (() => {
    try {
      return sessionStorage.getItem('brighton-clip-seen') === '1';
    } catch {
      return false;
    }
  })();

  if (seen || lite) {
    // Fast non-blocking slit wipe without snapping opacity/clip closed
    const slit = document.createElement('div');
    slit.className = 'fx-clip-slit';
    slit.setAttribute('aria-hidden', 'true');
    el.append(slit);
    const a = slit.animate(
      [
        { transform: 'scaleX(0.2)', opacity: 0.95 },
        { transform: 'scaleX(1.1)', opacity: 0 },
      ],
      { duration: 550, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', fill: 'forwards' },
    );
    a.onfinish = () => slit.remove();
    return () => {
      a.cancel();
      slit.remove();
    };
  }

  try {
    sessionStorage.setItem('brighton-clip-seen', '1');
  } catch {
    // ignore
  }

  const dur = 950;
  el.classList.add('fx-clip-on');
  const curtain = document.createElement('div');
  curtain.className = 'fx-clip-curtain';
  curtain.setAttribute('aria-hidden', 'true');
  const slit = document.createElement('div');
  slit.className = 'fx-clip-slit';
  curtain.append(slit);
  document.body.append(curtain);

  el.style.clipPath = 'inset(49.7% 0% 49.7% 0%)';
  el.style.transform = 'scale(1.03)';

  const slitAnim = slit.animate(
    [
      { transform: 'scaleX(0.15)', opacity: 1 },
      { transform: 'scaleX(1.08)', opacity: 0.9, offset: 0.45 },
      { transform: 'scaleX(1.25)', opacity: 0 },
    ],
    { duration: dur * 0.72, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', fill: 'forwards' },
  );

  const curtainAnim = curtain.animate([{ opacity: 1 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], {
    duration: dur * 0.78,
    easing: 'cubic-bezier(0.76, 0, 0.24, 1)',
    fill: 'forwards',
  });

  const revealAnim = el.animate(
    [
      { clipPath: 'inset(49.7% 0% 49.7% 0%)', transform: 'scale(1.03)' },
      { clipPath: 'inset(0% 0% 0% 0%)', transform: 'scale(1)' },
    ],
    { duration: dur, delay: 90, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', fill: 'forwards' },
  );

  let cleaned = false;
  const finish = () => {
    if (cleaned) return;
    cleaned = true;
    curtain.remove();
    el.style.removeProperty('clip-path');
    el.style.removeProperty('transform');
    el.classList.remove('fx-clip-on');
  };

  revealAnim.onfinish = finish;
  const failsafe = window.setTimeout(finish, dur + 400);

  return () => {
    window.clearTimeout(failsafe);
    slitAnim.cancel();
    curtainAnim.cancel();
    revealAnim.cancel();
    finish();
  };
};
