/**
 * Path reveal (Admissions procedure). A line runs through the step markers and draws itself as the page
 * scrolls; each step lights up as the line reaches it, and un-lights if the visitor scrolls back.
 *
 * Markup: steps with `data-path-step`, each holding a marker with `data-path-dot`.
 * Without the effect the steps are a plain numbered list.
 */
import type { Mount } from './types';
import { clamp, onScrollFrame } from './util';

const NS = 'http://www.w3.org/2000/svg';

export const mount: Mount = (el) => {
  const steps = [...el.querySelectorAll<HTMLElement>('[data-path-step]')];
  if (steps.length < 2) return;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'fx-path');
  svg.setAttribute('aria-hidden', 'true');
  const track = document.createElementNS(NS, 'path');
  track.setAttribute('class', 'fx-path__track');
  const line = document.createElementNS(NS, 'path');
  line.setAttribute('class', 'fx-path__line');
  svg.append(track, line);
  el.prepend(svg);
  el.classList.add('fx-path-on');

  let length = 0;
  // Samples of the path: [y, length so far], to find how far along the line a scroll position is.
  let samples: [number, number][] = [];
  let dotY: number[] = [];

  const build = () => {
    const box = el.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    svg.setAttribute('width', String(box.width));
    svg.setAttribute('height', String(box.height));
    const pts = steps.map((s) => {
      const d = (s.querySelector('[data-path-dot]') ?? s).getBoundingClientRect();
      return [d.left + d.width / 2 - box.left, d.top + d.height / 2 - box.top] as const;
    });
    dotY = pts.map((p) => p[1]);
    let d = `M ${pts[0]![0]} ${pts[0]![1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1]!;
      const [x1, y1] = pts[i]!;
      const dy = (y1 - y0) / 2;
      d += ` C ${x0} ${y0 + dy}, ${x1} ${y1 - dy}, ${x1} ${y1}`;
    }
    track.setAttribute('d', d);
    line.setAttribute('d', d);
    length = line.getTotalLength();
    line.style.strokeDasharray = `${length} ${length}`;
    samples = [];
    for (let i = 0; i <= 160; i++) {
      const l = (length * i) / 160;
      samples.push([line.getPointAtLength(l).y, l]);
    }
    update();
  };

  const update = () => {
    if (!length) return;
    const box = el.getBoundingClientRect();
    const y = window.innerHeight * 0.62 - box.top; // the "pen" sits a little below the middle of the screen
    let drawn = 0;
    for (const [sy, l] of samples) if (sy <= y) drawn = Math.max(drawn, l);
    if (y >= (samples.at(-1)?.[0] ?? Infinity)) drawn = length;
    line.style.strokeDashoffset = String(length - clamp(drawn, 0, length));
    steps.forEach((s, i) => s.classList.toggle('is-lit', y >= dotY[i]! - 4));
  };

  const ro = new ResizeObserver(build);
  ro.observe(el);
  const stopScroll = onScrollFrame(update);
  build();

  return () => {
    ro.disconnect();
    stopScroll();
    svg.remove();
    el.classList.remove('fx-path-on');
    steps.forEach((s) => s.classList.remove('is-lit'));
  };
};
