/**
 * Tabs for any `[data-tabs]` block. Without scripts every panel is listed one after another with its own
 * heading; with scripts the hidden tab row appears and one panel shows at a time (arrow keys, Home, End).
 */
for (const root of document.querySelectorAll<HTMLElement>('[data-tabs]')) {
  const list = root.querySelector<HTMLElement>('[data-tabs-list]');
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[data-tabs-list] [role="tab"]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-tab-panel]')];
  if (!list || tabs.length < 2 || tabs.length !== panels.length) continue;

  list.setAttribute('role', 'tablist');
  panels.forEach((p, i) => {
    p.setAttribute('role', 'tabpanel');
    p.setAttribute('aria-labelledby', tabs[i]!.id);
    p.tabIndex = 0;
  });
  list.hidden = false;
  root.classList.add('is-tabs');

  let current = 0;
  const select = (i: number, focus = false) => {
    current = (i + tabs.length) % tabs.length;
    tabs.forEach((t, k) => {
      const on = k === current;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panels[k]!.hidden = !on;
    });
    if (focus) tabs[current]!.focus();
  };
  select(0);
  tabs.forEach((t, i) => t.addEventListener('click', () => select(i)));
  list.addEventListener('keydown', (e) => {
    const to: Record<string, number> = {
      ArrowRight: current + 1,
      ArrowLeft: current - 1,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!(e.key in to)) return;
    e.preventDefault();
    select(to[e.key]!, true);
  });
}
