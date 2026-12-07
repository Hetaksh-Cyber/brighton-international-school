/**
 * Scroll reveal, number count-up, live scroll-progress bar, and header scrolled state.
 * Loaded on every page from Base.astro.
 */

const REVEAL_SELECTOR = [
  'main .section .wrap > :is(h2, .eyebrow, .lead, .btn-row, .callout, .table-scroll)',
  'main .grid > *',
  'main .prose > :is(h2, figure, .table-scroll, blockquote)',
  'main .photo-grid',
  '.site-footer__grid > *',
].join(', ');
const STAGGER_MS = 80;
const MAX_STAGGER_MS = 320;
const COUNT_MS = 1200;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setUpReveal(): void {
  if (!('IntersectionObserver' in window)) return;
  const fold = window.innerHeight;
  const targets = [...document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)].filter(
    (el) => el.getBoundingClientRect().top > fold && !el.closest('.reveal') && !el.closest('[data-fx]'),
  );
  if (targets.length === 0) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        observer.unobserve(el);
        el.classList.add('is-in');
        const done = (event: TransitionEvent) => {
          if (event.target !== el) return;
          el.removeEventListener('transitionend', done);
          el.classList.remove('reveal', 'is-in');
          el.style.removeProperty('--reveal-delay');
          if (el.getAttribute('style') === '') el.removeAttribute('style');
        };
        el.addEventListener('transitionend', done);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
  );

  for (const el of targets) {
    const parent = el.parentElement;
    if (parent?.classList.contains('grid')) {
      const index = [...parent.children].indexOf(el);
      el.style.setProperty('--reveal-delay', `${Math.min(index * STAGGER_MS, MAX_STAGGER_MS)}ms`);
    }
    el.classList.add('reveal');
    observer.observe(el);
  }
}

function setUpCountUp(): void {
  if (!('IntersectionObserver' in window)) return;
  const fold = window.innerHeight;
  const figures = [...document.querySelectorAll<HTMLElement>('[data-count]')].filter(
    (el) => el.getBoundingClientRect().top > fold,
  );
  if (figures.length === 0) return;

  const run = (el: HTMLElement) => {
    const match = /^(\d+)(.*)$/.exec(el.textContent?.trim() ?? '');
    if (!match) return;
    const target = Number(match[1]);
    const suffix = match[2] ?? '';
    if (target >= 1900 && target <= 2100) return;
    el.setAttribute('aria-label', `${target}${suffix}`);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / COUNT_MS, 1);
      const eased = 1 - (1 - t) ** 3;
      el.textContent = `${Math.round(target * eased)}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
      else el.removeAttribute('aria-label');
    };
    requestAnimationFrame(tick);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        run(entry.target as HTMLElement);
      }
    },
    { threshold: 0.6 },
  );
  figures.forEach((el) => observer.observe(el));
}

function setUpScrollChrome(): void {
  const header = document.querySelector<HTMLElement>('[data-header]');
  const bar = document.querySelector<HTMLElement>('.scroll-progress');
  let ticking = false;
  const update = () => {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 12);
    if (bar) {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / max));
      bar.style.setProperty('--scroll-p', p.toFixed(4));
    }
    ticking = false;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  window.addEventListener('resize', update, { passive: true });
  update();
}

setUpScrollChrome();
if (!reducedMotion.matches) {
  setUpReveal();
  setUpCountUp();
}
