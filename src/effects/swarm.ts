/**
 * Agentic Cursor Build (Home Robotics spotlight & Robotics page).
 * A swarm of named robot cursors flies across the grid and builds every [data-build] card
 * progressively as the visitor scrolls through the section (plus a Replay button).
 * Every card is guaranteed visible once scrolled into view or after the failsafe timer.
 */
import type { Mount } from './types';
import { clamp, onScrollFrame } from './util';

const NAMES = ['ATL-Architect', 'CAD-Bot', 'Py-Agent', 'Arduino-AI', 'UI-Assembler'];
const NS = 'http://www.w3.org/2000/svg';

function makeCursor(label: string): HTMLElement {
  const c = document.createElement('div');
  c.className = 'fx-bot';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '22');
  svg.setAttribute('height', '22');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', 'M3 2 L20 11 L12.5 12.8 L9 21 Z');
  svg.append(p);
  const tag = document.createElement('span');
  tag.textContent = label;
  c.append(svg, tag);
  return c;
}

export const mount: Mount = (el, { lite }) => {
  const targets = [...el.querySelectorAll<HTMLElement>('[data-build]')];
  if (targets.length === 0) return;

  const rebuild = el.querySelector<HTMLButtonElement>('[data-swarm-rebuild]');
  const layer = document.createElement('div');
  layer.className = 'fx-swarm';
  layer.setAttribute('aria-hidden', 'true');
  el.append(layer);
  el.classList.add('fx-swarm-on');

  const botCount = Math.min(targets.length, lite ? 3 : 5);
  const bots = Array.from({ length: botCount }, (_, b) => {
    const bot = makeCursor(NAMES[b % NAMES.length]!);
    layer.append(bot);
    return bot;
  });

  let maxBuilt = -1;
  let replayTimers: number[] = [];
  let replaying = false;

  const clearTimers = () => {
    replayTimers.forEach(clearTimeout);
    replayTimers = [];
  };

  const placeBotsAt = (idx: number) => {
    const box = el.getBoundingClientRect();
    const target = targets[clamp(idx, 0, targets.length - 1)]!;
    const tr = target.getBoundingClientRect();
    const tx = tr.left - box.left + tr.width * 0.5;
    const ty = tr.top - box.top + Math.min(tr.height * 0.4, 52);
    const spreadStep = Math.min(90, Math.max(32, (box.width - 140) / Math.max(1, botCount)));

    bots.forEach((bot, b) => {
      const spreadX = (b - (botCount - 1) * 0.5) * spreadStep;
      const spreadY = ((b % 2) * 2 - 1) * 24;
      const bx = clamp(tx + spreadX, 12, Math.max(36, box.width - 115));
      const by = clamp(ty + spreadY, 12, Math.max(36, box.height - 40));
      bot.style.transition = 'transform 0.42s cubic-bezier(0.22, 0.61, 0.36, 1), opacity 0.3s';
      bot.style.transform = `translate(${bx.toFixed(0)}px, ${by.toFixed(0)}px)`;
      bot.style.opacity = idx >= targets.length - 1 ? '0' : '1';
    });
  };

  let failsafe = 0;
  const startFailsafe = () => {
    if (failsafe) return;
    failsafe = window.setTimeout(() => {
      applyCount(targets.length - 1);
    }, 4500);
  };

  const applyCount = (builtUpTo: number) => {
    if (builtUpTo <= maxBuilt) return;
    const prev = maxBuilt;
    maxBuilt = Math.min(targets.length - 1, builtUpTo);
    for (let i = Math.max(0, prev + 1); i <= maxBuilt; i++) {
      targets[i]!.classList.add('is-built');
    }
    placeBotsAt(maxBuilt);
    const leadBot = bots[maxBuilt % botCount];
    if (leadBot) {
      leadBot.classList.remove('is-click');
      void leadBot.offsetWidth;
      leadBot.classList.add('is-click');
    }
  };

  const updateScroll = () => {
    if (replaying) return;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    if (r.top < vh * 0.88) startFailsafe();
    const p = clamp((vh * 0.85 - r.top) / Math.max(240, Math.min(r.height * 0.72, vh * 0.85)));
    const nextIdx = Math.floor(p * targets.length) - (p < 0.04 ? 1 : 0);
    if (nextIdx >= 0) applyCount(nextIdx);
    if (p >= 0.96) applyCount(targets.length - 1);
  };

  const stopScroll = onScrollFrame(updateScroll);

  const runReplay = () => {
    if (replaying) return;
    replaying = true;
    clearTimers();
    maxBuilt = -1;
    for (const t of targets) t.classList.remove('is-built');
    for (const bot of bots) bot.style.opacity = '1';
    if (rebuild) rebuild.disabled = true;

    const stepMs = Math.max(95, Math.min(260, 2600 / targets.length));
    targets.forEach((_, i) => {
      replayTimers.push(
        window.setTimeout(() => {
          applyCount(i);
          if (i === targets.length - 1) {
            replaying = false;
            if (rebuild) rebuild.disabled = false;
          }
        }, 120 + i * stepMs),
      );
    });
  };

  rebuild?.addEventListener('click', runReplay);
  if (rebuild) rebuild.hidden = false;

  return () => {
    stopScroll();
    window.clearTimeout(failsafe);
    clearTimers();
    rebuild?.removeEventListener('click', runReplay);
    if (rebuild) {
      rebuild.hidden = true;
      rebuild.disabled = false;
    }
    layer.remove();
    el.classList.remove('fx-swarm-on');
    for (const t of targets) t.classList.remove('is-built');
  };
};
