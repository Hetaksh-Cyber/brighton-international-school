/**
 * 3D page fly-through (Home programmes, About timeline).
 * Tilts the spatial floor plane into a 3D Brighton blue corridor and glides the camera forward
 * through each stage as the visitor scrolls. Supports interactive stage index pills ([data-fly-nav]).
 */
import type { Mount } from './types';
import { clamp, onScrollFrame } from './util';

export const mount: Mount = (el, { lite }) => {
  const track = el.querySelector<HTMLElement>('[data-fly-track]');
  const stage = track?.querySelector<HTMLElement>('[data-fly-stage]');
  const items = stage ? [...stage.querySelectorAll<HTMLElement>('[data-fly-item]')] : [];
  if (!track || !stage || items.length < 2) return;
  const n = items.length;
  const counter = el.querySelector<HTMLElement>('[data-fly-count]');
  const navBtns = [...el.querySelectorAll<HTMLButtonElement>('[data-fly-nav]')];
  const depth = lite ? 650 : 960;

  const grid = document.createElement('div');
  grid.className = 'fx-fly-grid';
  grid.setAttribute('aria-hidden', 'true');
  stage.prepend(grid);

  el.style.setProperty('--fly-n', String(n));
  el.classList.add('fx-fly');

  let progress = 0;
  const update = () => {
    const r = track.getBoundingClientRect();
    const travel = r.height - window.innerHeight;
    progress = travel > 0 ? clamp(-r.top / travel) : 0;
    const at = progress * (n - 1);
    grid.style.setProperty('--fly-grid-y', `${(progress * 260) % 64}px`);

    items.forEach((item, i) => {
      const d = i - at;
      const side = i % 2 === 0 ? -1 : 1;
      const x = lite ? 0 : side * Math.min(Math.abs(d), 1.5) * 8.5;
      const z = -d * depth;
      const tiltX = clamp(d * 6, -12, 12);
      const tiltY = lite ? 0 : clamp(-side * d * 5, -10, 10);
      const opacity = d < 0 ? clamp(1 + d * 2.1) : clamp(1 - d * 0.3);
      const focused = Math.abs(d) < 0.5;
      item.style.transform = `translate3d(${x}vw, ${-d * 4.5}vh, ${z}px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
      item.style.opacity = opacity < 0.02 ? '0' : opacity.toFixed(3);
      item.style.pointerEvents = focused ? 'auto' : 'none';
      item.style.zIndex = String(1000 - Math.round(Math.abs(d) * 10));
      item.classList.toggle('is-focus', focused);
    });
    const activeIdx = Math.min(n - 1, Math.round(at));
    if (counter) counter.textContent = `0${activeIdx + 1} / 0${n}`;
    navBtns.forEach((b, idx) => b.setAttribute('aria-pressed', String(idx === activeIdx)));
  };
  const stopScroll = onScrollFrame(update);

  const scrollToIdx = (i: number) => {
    const r = track.getBoundingClientRect();
    const travel = r.height - window.innerHeight;
    const target = window.scrollY + r.top + (travel * i) / (n - 1);
    window.scrollTo({ top: target, behavior: 'smooth' });
  };

  const onFocus = (e: FocusEvent) => {
    const i = items.findIndex((it) => it.contains(e.target as Node));
    if (i < 0) return;
    const r = track.getBoundingClientRect();
    const travel = r.height - window.innerHeight;
    const target = window.scrollY + r.top + (travel * i) / (n - 1);
    window.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior });
  };
  stage.addEventListener('focusin', onFocus);

  const onNavClick = (e: Event) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const idx = Number(btn.dataset['flyNav'] ?? 0);
    scrollToIdx(idx);
  };
  navBtns.forEach((b) => b.addEventListener('click', onNavClick));

  return () => {
    stopScroll();
    stage.removeEventListener('focusin', onFocus);
    navBtns.forEach((b) => b.removeEventListener('click', onNavClick));
    grid.remove();
    el.classList.remove('fx-fly');
    el.style.removeProperty('--fly-n');
    for (const item of items) {
      item.style.removeProperty('transform');
      item.style.removeProperty('opacity');
      item.style.removeProperty('pointer-events');
      item.style.removeProperty('z-index');
      item.classList.remove('is-focus');
    }
  };
};
