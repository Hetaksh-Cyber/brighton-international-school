/** Small helpers shared by the effects. */

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const smooth = (t: number): number => t * t * (3 - 2 * t);

/**
 * Runs `frame(dt)` on every animation frame while the element is on screen and the tab is visible.
 * Returns a function that stops it for good.
 */
export function loopWhileVisible(el: Element, frame: (dtSeconds: number, now: number) => void): () => void {
  let raf = 0;
  let last = 0;
  let onScreen = false;
  let stopped = false;
  const tick = (now: number) => {
    raf = 0;
    if (stopped || !onScreen || document.hidden) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    frame(dt, now);
    raf = requestAnimationFrame(tick);
  };
  const start = () => {
    if (!raf && onScreen && !document.hidden && !stopped) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  };
  const io = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    start();
  });
  io.observe(el);
  document.addEventListener('visibilitychange', start);
  return () => {
    stopped = true;
    io.disconnect();
    document.removeEventListener('visibilitychange', start);
    if (raf) cancelAnimationFrame(raf);
  };
}

/**
 * Calls `update()` once per frame after the page scrolls or resizes (never more often), plus once now.
 * Returns a function that removes the listeners.
 */
export function onScrollFrame(update: () => void): () => void {
  let raf = 0;
  const schedule = () => {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        update();
      });
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  update();
  return () => {
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    if (raf) cancelAnimationFrame(raf);
  };
}

/** Waits for an <img> to finish loading and decoding. Resolves false if it fails. */
export async function imageReady(img: HTMLImageElement): Promise<boolean> {
  try {
    if (!img.complete)
      await new Promise((res, rej) => {
        img.addEventListener('load', res, { once: true });
        img.addEventListener('error', rej, { once: true });
      });
    await img.decode().catch(() => undefined);
    return img.naturalWidth > 0;
  } catch {
    return false;
  }
}

/** UV scale and offset that make a texture cover a box, like CSS `object-fit: cover`. */
export function coverUv(boxW: number, boxH: number, imgW: number, imgH: number): [number, number, number, number] {
  const s = Math.max(boxW / imgW, boxH / imgH);
  const sx = boxW / (imgW * s);
  const sy = boxH / (imgH * s);
  return [sx, sy, (1 - sx) / 2, (1 - sy) / 2];
}

/** Device pixel ratio, capped so that big phone screens don't render four times the pixels. */
export const dpr = (lite: boolean): number => Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 2);
