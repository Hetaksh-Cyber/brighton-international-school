import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { legacyRedirects } from '~/lib/redirects.mjs';

/** Paths that exist as page files in src/pages. */
function pagePathsOnDisk(dir = 'src/pages', base = '/'): Set<string> {
  const out = new Set<string>();
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('[') || entry.name === 'api') continue;
    if (entry.isDirectory()) {
      for (const p of pagePathsOnDisk(`${dir}/${entry.name}`, `${base}${entry.name}/`)) out.add(p);
    } else if (entry.name.endsWith('.astro')) {
      out.add(entry.name === 'index.astro' ? base : `${base}${entry.name.replace(/\.astro$/, '')}/`);
    }
  }
  return out;
}

describe('legacy redirects', () => {
  const targets = pagePathsOnDisk();

  it.each(Object.entries(legacyRedirects))('%s -> %s points at a real page', (_from, to) => {
    const path = (typeof to === 'string' ? to : (to as { destination: string }).destination).split('#')[0]!;
    const known = targets.has(path) || /^\/parents\/faq\/[\w-]+\/$/.test(path);
    expect(known, `${path} is not a page on the new site`).toBe(true);
  });
});
