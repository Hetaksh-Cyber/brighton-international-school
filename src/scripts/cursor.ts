/**
 * Custom magnetic cursor follower and bento spotlight border tracker.
 * Runs only on fine pointers (hover: hover) when reduced motion is not requested.
 */

export function initCursor(): () => void {
  if (
    !window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return () => undefined;
  }

  const root = document.createElement('div');
  root.className = 'fx-cursor';
  root.setAttribute('aria-hidden', 'true');
  const dot = document.createElement('span');
  dot.className = 'fx-cursor__dot';
  const ring = document.createElement('span');
  ring.className = 'fx-cursor__ring';
  const label = document.createElement('span');
  label.className = 'fx-cursor__label';
  ring.append(label);
  root.append(ring, dot);
  document.body.append(root);

  let tx = -120;
  let ty = -120;
  let cx = -120;
  let cy = -120;
  let raf = 0;
  let active = false;
  let lastLabel = '';

  const tick = () => {
    raf = 0;
    cx += (tx - cx) * 0.24;
    cy += (ty - cy) * 0.24;
    root.style.setProperty('--cx', `${cx.toFixed(1)}px`);
    root.style.setProperty('--cy', `${cy.toFixed(1)}px`);
    if (Math.abs(tx - cx) > 0.25 || Math.abs(ty - cy) > 0.25) {
      raf = requestAnimationFrame(tick);
    }
  };

  const onMove = (e: PointerEvent) => {
    tx = e.clientX;
    ty = e.clientY;
    if (!active) {
      active = true;
      cx = tx;
      cy = ty;
      root.classList.add('is-visible');
    }
    const target = e.target as HTMLElement | null;
    const cursorEl = target?.closest<HTMLElement>('[data-cursor]');
    const nextLabel = cursorEl?.dataset['cursor'] ?? '';
    if (nextLabel !== lastLabel) {
      lastLabel = nextLabel;
      label.textContent = nextLabel;
      root.classList.toggle('has-label', Boolean(nextLabel));
    }
    const interactive = Boolean(target?.closest('a, button, [data-magnetic], summary, input, select, textarea'));
    root.classList.toggle('is-hover', interactive && !nextLabel);

    const card = target?.closest<HTMLElement>('.card, .bento-card');
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(1)}px`);
      card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(1)}px`);
    }

    if (!raf) raf = requestAnimationFrame(tick);
  };

  const onDown = () => root.classList.add('is-down');
  const onUp = () => root.classList.remove('is-down');
  const onLeave = () => {
    active = false;
    root.classList.remove('is-visible', 'is-hover', 'has-label', 'is-down');
  };

  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  window.addEventListener('pointerup', onUp, { passive: true });
  document.documentElement.addEventListener('mouseleave', onLeave);

  return () => {
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointerup', onUp);
    document.documentElement.removeEventListener('mouseleave', onLeave);
    root.remove();
  };
}
