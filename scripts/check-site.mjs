#!/usr/bin/env node
/**
 * Checks the built site (dist/client) without a browser:
 * every internal link and image points at something that exists, and every page has
 * a language, a title, a description, exactly one h1, alt text on every image and no missing-photo
 * placeholder; every #section a link names exists on its page; and every inline script and style is
 * allowed by the page's Content Security Policy.
 *   npm run build && npm run check:site
 */
import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist/client');
const { legacyRedirects } = await import('../src/lib/redirects.mjs');
const SERVER_ROUTES = [/^\/api\//, /^\/robots\.txt$/];

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}
async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function resolves(path) {
  if (SERVER_ROUTES.some((r) => r.test(path))) return true;
  if (legacyRedirects[path] || legacyRedirects[path.replace(/\/$/, '')]) return true;
  const clean = decodeURIComponent(path);
  if (clean.endsWith('/')) return exists(join(DIST, clean, 'index.html'));
  return (await exists(join(DIST, clean))) || exists(join(DIST, clean, 'index.html'));
}

const problems = [];
let pages = 0;
let links = 0;
const checked = new Map();
/** page path -> ids on it, and every link that names a #section, checked once all pages are read. */
const pageIds = new Map();
const fragmentLinks = [];

for await (const file of walk(DIST)) {
  if (!file.endsWith('.html')) continue;
  const html = await readFile(file, 'utf8');
  const page = `/${relative(DIST, dirname(file))}/`.replace(/\/+/g, '/');
  if (/http-equiv="refresh"/.test(html) || page === '/admin/') continue; // redirect stubs and the CMS shell
  pages += 1;
  const report = (msg) => problems.push(`${page}: ${msg}`);

  if (!/<html[^>]+lang="[A-Za-z-]+"/.test(html)) report('missing <html lang>');
  if (!/<title>[^<]{5,}<\/title>/.test(html)) report('missing or short <title>');
  if (!/<meta name="description" content="[^"]{20,}"/.test(html)) report('missing meta description');
  const h1s = html.match(/<h1[\s>]/g)?.length ?? 0;
  if (h1s !== 1) report(`${h1s} <h1> elements`);
  for (const img of html.match(/<img\b[^>]*>/g) ?? []) {
    if (!/\balt(=|[\s>])/.test(img)) report(`image without alt: ${img.slice(0, 80)}`);
  }
  checkCsp(html, report);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  pageIds.set(page, new Set(ids));
  if (html.includes('class="photo-missing')) report('a photo is missing (placeholder shown)');
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dupes.length) report(`duplicate ids: ${[...new Set(dupes)].join(', ')}`);

  const html2 = html.replace(/<template[\s\S]*?<\/template>/g, '');
  for (const m of html2.matchAll(/\shref="(#[^"]+)"/g)) fragmentLinks.push({ page, target: page, id: m[1].slice(1) });
  for (const m of html2.matchAll(/\s(?:href|src|srcset)="([^"]+)"/g)) {
    for (const raw of m[1].split(',').map((s) => s.trim().split(/\s+/)[0])) {
      if (!raw || !raw.startsWith('/') || raw.startsWith('//')) continue;
      const path = raw.split('#')[0].split('?')[0];
      if (!path) continue;
      const hash = raw.split('#')[1];
      if (hash && path.endsWith('/')) fragmentLinks.push({ page, target: path, id: decodeURIComponent(hash) });
      links += 1;
      if (!checked.has(path)) checked.set(path, await resolves(path));
      if (!checked.get(path)) report(`broken link ${path}`);
      else if (legacyRedirects[path.replace(/\/$/, '')])
        report(`link to old address ${path}; link the new page instead`);
    }
  }
}

for (const { page, target, id } of fragmentLinks) {
  const ids = pageIds.get(target);
  if (ids && !ids.has(id)) problems.push(`${page}: link to #${id} on ${target}, which has no such section`);
}

console.info(`Checked ${pages} pages, ${links} internal links and ${fragmentLinks.length} links to sections.`);
if (problems.length) {
  console.error(`${problems.length} problems:\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.info('No problems found.');

/**
 * The CSP <meta> lists a hash for each inline script and style. A browser blocks anything
 * without one, and style="" attributes, so catch those before a visitor does.
 * @param {string} html
 * @param {(msg: string) => void} report
 */
function checkCsp(html, report) {
  const csp = html.match(/<meta http-equiv="content-security-policy" content="([^"]+)"/)?.[1];
  if (!csp) return report('missing Content Security Policy');
  const allowed = (kind) => csp.split(';').find((d) => d.trim().startsWith(`${kind}-src `)) ?? '';
  const sha = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/type="application\/ld\+json"/.test(m[1])) continue; // data, not executed
    if (!allowed('script').includes(sha(m[2]))) report('inline script not allowed by the CSP');
  }
  for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    if (!allowed('style').includes(sha(m[1]))) report('inline style not allowed by the CSP');
  }
  if (/<[a-z][^>]*\sstyle="/.test(html)) {
    report('style="" attribute (blocked by the CSP)');
  }
}
