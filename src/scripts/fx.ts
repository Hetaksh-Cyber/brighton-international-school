/**
 * Loads each section's signature effect (src/effects/) when its element comes near the screen,
 * plus the custom magnetic cursor follower on fine pointers.
 */
import type { Cleanup, FxContext, Mount } from '~/effects/types';
import { initCursor } from '~/scripts/cursor';

const effects: Record<string, () => Promise<{ mount: Mount }>> = {
  clipreveal: () => import('~/effects/clipreveal'),
  ink: () => import('~/effects/ink'),
  flythrough: () => import('~/effects/flythrough'),
  momentum: () => import('~/effects/momentum'),
  disintegrate: () => import('~/effects/disintegrate'),
  genie: () => import('~/effects/genie'),
  flip3d: () => import('~/effects/flip3d'),
  tunnel: () => import('~/effects/tunnel'),
  cylinder: () => import('~/effects/cylinder'),
  swarm: () => import('~/effects/swarm'),
  path: () => import('~/effects/path'),
  constellation: () => import('~/effects/constellation'),
  spotlight: () => import('~/effects/spotlight'),
  route: () => import('~/effects/route'),
  beam: () => import('~/effects/beam'),
};
const HEAVY = new Set(['ink', 'tunnel', 'disintegrate', 'constellation', 'flip3d', 'cylinder']);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const coarse = window.matchMedia('(pointer: coarse), (max-width: 700px)');
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const cleanups: Cleanup[] = [];
let observer: IntersectionObserver | undefined;

async function start(el: HTMLElement): Promise<void> {
  const name = el.dataset['fx'] ?? '';
  const load = effects[name];
  if (!load || el.dataset['fxState']) return;
  el.dataset['fxState'] = 'loading';
  try {
    const { mount } = await load();
    if (reduced.matches) return;
    const ctx: FxContext = { lite: coarse.matches };
    const cleanup = await mount(el, ctx);
    el.dataset['fxState'] = cleanup ? 'on' : 'off';
    if (cleanup) cleanups.push(cleanup);
  } catch (err) {
    el.dataset['fxState'] = 'failed';
    console.warn(`[fx] ${name}:`, err);
  }
}

function setUp(): void {
  if (reduced.matches || !('IntersectionObserver' in window)) return;
  cleanups.push(initCursor());
  const targets = [...document.querySelectorAll<HTMLElement>('[data-fx]')].filter((el) => {
    const name = el.dataset['fx'] ?? '';
    return name in effects && !(saveData && HEAVY.has(name));
  });
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        observer?.unobserve(e.target);
        void start(e.target as HTMLElement);
      }
    },
    { rootMargin: '320px 0px' },
  );
  for (const el of targets) observer.observe(el);
  setUpMagnetic();
}

function setUpMagnetic(): void {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  for (const btn of document.querySelectorAll<HTMLElement>('[data-magnetic]')) {
    const move = (e: PointerEvent) => {
      const r = btn.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.18;
      const y = (e.clientY - r.top - r.height / 2) * 0.3;
      btn.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    const leave = () => btn.style.removeProperty('transform');
    btn.addEventListener('pointermove', move);
    btn.addEventListener('pointerleave', leave);
    cleanups.push(() => {
      btn.removeEventListener('pointermove', move);
      btn.removeEventListener('pointerleave', leave);
      leave();
    });
  }
}

function tearDown(): void {
  observer?.disconnect();
  while (cleanups.length) cleanups.pop()?.();
  for (const el of document.querySelectorAll<HTMLElement>('[data-fx-state]')) delete el.dataset['fxState'];
}

reduced.addEventListener('change', () => (reduced.matches ? tearDown() : setUp()));
setUp();
