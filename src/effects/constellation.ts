/**
 * Constellation (Alumni). Points of light drift slowly and join up when they come close, like a network of
 * people who keep in touch; the pointer gently pulls nearby points towards it.
 */
import type { Mount } from './types';
import { dpr, loopWhileVisible } from './util';

export const mount: Mount = (el, { lite }) => {
  const canvas = document.createElement('canvas');
  canvas.className = 'fx-stars';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const N = lite ? 42 : 90;
  const pts = Array.from({ length: N }, () => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.02,
    vy: (Math.random() - 0.5) * 0.02,
    gold: Math.random() < 0.2,
  }));
  let w = 0;
  let h = 0;
  let ratio = 1;
  const resize = () => {
    const r = el.getBoundingClientRect();
    w = r.width;
    h = r.height;
    ratio = dpr(lite);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  let mx = -1;
  let my = -1;
  const onMove = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    mx = (e.clientX - r.left) / r.width;
    my = (e.clientY - r.top) / r.height;
  };
  const onLeave = () => {
    mx = -1;
  };
  el.addEventListener('pointermove', onMove, { passive: true });
  el.addEventListener('pointerleave', onLeave);
  el.prepend(canvas);
  el.classList.add('fx-stars-on');

  const stop = loopWhileVisible(el, (dt) => {
    const link = Math.min(170, Math.max(110, w / 7));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const p of pts) {
      if (mx >= 0) {
        const dx = mx - p.x;
        const dy = my - p.y;
        const d = Math.hypot(dx * w, dy * h);
        if (d < 220) {
          p.vx += (dx / Math.max(d, 1)) * w * 0.00012;
          p.vy += (dy / Math.max(d, 1)) * h * 0.00012;
        }
      }
      p.vx *= 0.985;
      p.vy *= 0.985;
      const s = Math.hypot(p.vx, p.vy);
      if (s < 0.006) {
        p.vx += (Math.random() - 0.5) * 0.002;
        p.vy += (Math.random() - 0.5) * 0.002;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 0 || p.x > 1) p.vx *= -1;
      if (p.y < 0 || p.y > 1) p.vy *= -1;
      p.x = Math.min(1, Math.max(0, p.x));
      p.y = Math.min(1, Math.max(0, p.y));
    }
    ctx.lineWidth = 1;
    for (let i = 0; i < N; i++) {
      const a = pts[i]!;
      for (let j = i + 1; j < N; j++) {
        const b = pts[j]!;
        const d = Math.hypot((a.x - b.x) * w, (a.y - b.y) * h);
        if (d < link) {
          ctx.strokeStyle = `rgba(143,184,255,${(1 - d / link) * 0.35})`;
          ctx.beginPath();
          ctx.moveTo(a.x * w, a.y * h);
          ctx.lineTo(b.x * w, b.y * h);
          ctx.stroke();
        }
      }
    }
    for (const p of pts) {
      ctx.fillStyle = p.gold ? '#f5a524' : 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, p.gold ? 2.4 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return () => {
    stop();
    ro.disconnect();
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', onLeave);
    el.classList.remove('fx-stars-on');
    canvas.remove();
  };
};
