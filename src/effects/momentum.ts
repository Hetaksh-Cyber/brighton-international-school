/**
 * Object Click Momentum (Home Beyond-Textbooks arena & Sports page).
 * Every badge/object has its own 2D rigid-body physics: sweeping your pointer knocks nearby
 * objects with momentum and bounce, and clicking fires a radial shockwave + cycles object colors.
 */
import type { Mount } from './types';
import { loopWhileVisible } from './util';

interface Body {
  el: HTMLElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  skin: number;
  pop: number;
}

export const mount: Mount = (el, { lite }) => {
  const arena = el.querySelector<HTMLElement>('[data-momentum-arena]') ?? el;
  const nodes = [...arena.querySelectorAll<HTMLElement>('[data-momentum-item]')];
  if (nodes.length < 2) return;

  const resetBtn = el.querySelector<HTMLButtonElement>('[data-momentum-reset]');
  let bodies: Body[] = [];
  let W = 0;
  let H = 0;

  const layout = () => {
    const r = arena.getBoundingClientRect();
    W = Math.max(300, r.width);
    const cols = lite ? 2 : Math.min(4, Math.max(2, Math.floor(W / 240)));
    const rows = Math.ceil(nodes.length / cols);
    const targetH = Math.max(360, rows * 68);
    arena.style.minHeight = `${targetH}px`;
    H = Math.max(targetH, arena.getBoundingClientRect().height);

    bodies = nodes.map((node, i) => {
      const bw = Math.max(120, node.offsetWidth || 160);
      const bh = Math.max(44, node.offsetHeight || 48);
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cellW = (W - 32) / cols;
      const cellH = (H - 32) / rows;
      const x = Math.min(W - bw - 12, Math.max(12, 16 + col * cellW + (cellW - bw) * 0.5));
      const y = Math.min(H - bh - 12, Math.max(12, 16 + row * cellH + (cellH - bh) * 0.5));
      const skin = Number(node.dataset['skin'] ?? i % 6);
      node.dataset['skin'] = String(skin);
      return {
        el: node,
        x,
        y,
        vx: ((i % 3) - 1) * 18,
        vy: ((i % 2) * 2 - 1) * 12,
        w: bw,
        h: bh,
        rot: ((i % 5) - 2) * 2.5,
        vrot: 0,
        skin,
        pop: 1,
      };
    });
  };

  arena.classList.add('fx-momentum-on');
  layout();

  let pmx = -9999;
  let pmy = -9999;
  let mvx = 0;
  let mvy = 0;

  const onMove = (e: PointerEvent) => {
    const r = arena.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    if (pmx > -9000) {
      mvx = Math.max(-750, Math.min(750, (mx - pmx) * 26));
      mvy = Math.max(-750, Math.min(750, (my - pmy) * 26));
      for (const b of bodies) {
        const cx = b.x + b.w * 0.5;
        const cy = b.y + b.h * 0.5;
        const dx = cx - mx;
        const dy = cy - my;
        const dist = Math.hypot(dx, dy);
        const reach = Math.max(b.w * 0.6, 85);
        if (dist < reach && dist > 0.1) {
          const k = (1 - dist / reach) * 0.55;
          b.vx += mvx * k + (dx / dist) * 140 * k;
          b.vy += mvy * k + (dy / dist) * 140 * k;
          b.vrot += (mvx - mvy) * 0.04 * k;
        }
      }
    }
    pmx = mx;
    pmy = my;
  };

  const onClick = (e: MouseEvent) => {
    const r = arena.getBoundingClientRect();
    const cx = e.clientX - r.left;
    const cy = e.clientY - r.top;
    const targetItem = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-momentum-item]');
    if (targetItem) e.preventDefault();
    for (const b of bodies) {
      const bx = b.x + b.w * 0.5;
      const by = b.y + b.h * 0.5;
      const dx = bx - cx;
      const dy = by - cy;
      const dist = Math.max(1, Math.hypot(dx, dy));
      if (b.el === targetItem) {
        b.skin = (b.skin + 1) % 6;
        b.el.dataset['skin'] = String(b.skin);
        b.pop = 1.18;
        b.vx += (Math.random() - 0.5) * 420;
        b.vy -= 220 + Math.random() * 140;
        b.vrot += (Math.random() - 0.5) * 28;
      } else if (dist < 260) {
        const push = (1 - dist / 260) * 420;
        b.vx += (dx / dist) * push;
        b.vy += (dy / dist) * push;
        b.vrot += (dx > 0 ? 1 : -1) * 14 * (1 - dist / 260);
      }
    }
  };

  const onReset = () => {
    for (const b of bodies) {
      b.vx = (Math.random() - 0.5) * 650;
      b.vy = (Math.random() - 0.5) * 520;
      b.vrot = (Math.random() - 0.5) * 35;
      b.skin = (b.skin + 1) % 6;
      b.el.dataset['skin'] = String(b.skin);
    }
  };

  arena.addEventListener('pointermove', onMove, { passive: true });
  arena.addEventListener('click', onClick);
  resetBtn?.addEventListener('click', onReset);

  const ro = new ResizeObserver(() => {
    const r = arena.getBoundingClientRect();
    W = Math.max(300, r.width);
    H = Math.max(320, r.height);
  });
  ro.observe(arena);

  const stop = loopWhileVisible(arena, (dt) => {
    const drag = Math.pow(0.24, dt);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]!;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vrot * dt;
      b.vx *= drag;
      b.vy *= drag;
      b.vrot *= Math.pow(0.15, dt);
      b.pop += (1 - b.pop) * Math.min(1, dt * 12);

      // Wall collisions
      if (b.x < 10) {
        b.x = 10;
        b.vx = Math.abs(b.vx) * 0.82;
      } else if (b.x + b.w > W - 10) {
        b.x = W - b.w - 10;
        b.vx = -Math.abs(b.vx) * 0.82;
      }
      if (b.y < 10) {
        b.y = 10;
        b.vy = Math.abs(b.vy) * 0.82;
      } else if (b.y + b.h > H - 10) {
        b.y = H - b.h - 10;
        b.vy = -Math.abs(b.vy) * 0.82;
      }

      // Soft body-body overlap repulsion
      for (let j = i + 1; j < bodies.length; j++) {
        const o = bodies[j]!;
        const ox = Math.min(b.x + b.w, o.x + o.w) - Math.max(b.x, o.x);
        const oy = Math.min(b.y + b.h, o.y + o.h) - Math.max(b.y, o.y);
        if (ox > 0 && oy > 0) {
          if (ox < oy) {
            const sign = b.x < o.x ? -1 : 1;
            const shift = ox * 0.5;
            b.x += sign * shift;
            o.x -= sign * shift;
            const avg = (b.vx + o.vx) * 0.5;
            b.vx = avg + sign * 45;
            o.vx = avg - sign * 45;
          } else {
            const sign = b.y < o.y ? -1 : 1;
            const shift = oy * 0.5;
            b.y += sign * shift;
            o.y -= sign * shift;
            const avg = (b.vy + o.vy) * 0.5;
            b.vy = avg + sign * 45;
            o.vy = avg - sign * 45;
          }
        }
      }

      b.el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg) scale(${b.pop.toFixed(3)})`;
    }
  });

  return () => {
    stop();
    ro.disconnect();
    arena.removeEventListener('pointermove', onMove);
    arena.removeEventListener('click', onClick);
    resetBtn?.removeEventListener('click', onReset);
    arena.classList.remove('fx-momentum-on');
    arena.style.removeProperty('min-height');
    for (const node of nodes) {
      node.style.removeProperty('transform');
      delete node.dataset['skin'];
    }
  };
};
