#!/usr/bin/env node
/**
 * Turns the built site into a copy that runs from static files with no server, at any address
 * (a GitHub Pages project site such as https://<user>.github.io/<repo>/ included):
 * - every link and asset path is relative, so the copy works in any folder;
 * - Prism answers inside the browser from prism/kb.json (offline mode: search and quoting, no AI service,
 *   no key), and enquiry forms send nothing and say so;
 * - every page carries a banner saying it is a demo, not the school's official site, and is kept out of
 *   search engines, so it can't be mistaken for the school's live website.
 * Astro's _astro/ folder becomes assets/, because some static hosts refuse paths that start with "_".
 *
 *   npm run build:pages   GitHub Pages: dist-pages/, folder links (about/). Set BASE_PATH (e.g. /my-repo)
 *                         so the 404 page finds its files; the workflow sets it from GitHub.
 *   npm run build:demo    File-style links (about/index.html) in dist-demo/, for hosts that don't serve
 *                         index.html for a folder.
 */
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SRC = join(ROOT, 'dist/client');
const PAGES = process.argv.includes('--pages');
const OUT = join(ROOT, PAGES ? 'dist-pages' : 'dist-demo');
/** GitHub's base path for a project site, e.g. "/brighton-site". Only the 404 page needs it. */
const BASE_PATH = (process.env['BASE_PATH'] ?? '').replace(/\/+$/, '');
const SKIP = [/^admin\//, /\.avif$/, /^sitemap.*\.xml$/, /^robots\.txt$/, /^prism\/kb-base\.json$/];
const BANNER =
  '<div role="note" style="position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:75;background:rgba(5,11,24,0.86);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#e2e8f0;font:500 12px/1.35 system-ui,sans-serif;padding:6px 14px;border-radius:999px;border:1px solid rgba(245,165,36,0.45);box-shadow:0 10px 28px rgba(5,11,24,0.45);white-space:nowrap;max-width:calc(100vw - 140px);overflow:hidden;text-overflow:ellipsis;pointer-events:none">' +
  '<span style="color:#f5a524;font-weight:700">Preview Build</span> · Brighton International School (static demo)</div>';

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

/** "/about/" seen from "academics/robotics/" becomes "../../about/index.html". */
function toRelative(url, fromDir) {
  if (!url.startsWith('/') || url.startsWith('//') || url.startsWith('/api/')) return url;
  const [path, hash] = url.split('#');
  const [pathname] = path.split('?');
  if (PAGES && pathname.endsWith('/')) {
    const rel = posix.relative(fromDir === '.' ? '' : fromDir, pathname.slice(1, -1));
    return (rel ? `${rel}/` : './') + (hash ? `#${hash}` : '');
  }
  const file = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
  const rel = posix.relative(fromDir, file.slice(1)) || 'index.html';
  return rel + (hash ? `#${hash}` : '');
}

/** Astro's "_astro/" output folder, renamed for hosts that refuse leading underscores. */
const ASSET_DIR = 'assets/';
const renameAssets = (text) => text.replaceAll('/_astro/', `/${ASSET_DIR}`);

function rewriteHtml(html, fromDir) {
  // The 404 page is served at any missing address, so it points at the site root through <base>.
  const is404 = fromDir === '.' && /<title>Page not found/.test(html);
  const dir = is404 ? '.' : fromDir;
  const rel = (u) => toRelative(u, dir);
  const shim = posix.relative(dir, 'demo/shim.js');
  const head = [
    is404 && (PAGES || BASE_PATH) ? `<base href="${BASE_PATH}/">` : '',
    `<script src="${shim}" data-links="${PAGES ? 'folders' : 'files'}"></script>`,
    '<meta name="robots" content="noindex">',
  ].join('');
  return renameAssets(html)
    .replace(/url\(\/assets\//g, `url(${posix.relative(dir, 'assets') || '.'}/`)
    .replace(/<meta name="robots"[^>]*>/, '')
    .replace(/<meta http-equiv="content-security-policy"[^>]*>/, '')
    .replace(/<link rel="sitemap"[^>]*>/, '')
    .replace(/<source\b[^>]*type="image\/avif"[^>]*>/g, '')
    .replace(/\s(href|src|data-full|action)="([^"]*)"/g, (_, attr, url) => ` ${attr}="${rel(url)}"`)
    .replace(
      /\ssrcset="([^"]*)"/g,
      (_, set) =>
        ` srcset="${set
          .split(',')
          .map((part) => {
            const [url, ...rest] = part.trim().split(/\s+/);
            return [rel(url), ...rest].join(' ');
          })
          .join(', ')}"`,
    )
    .replace('<head>', `<head>${head}`)
    .replace(/<body([^>]*)>/, `<body$1>${BANNER}`);
}

await rm(OUT, { recursive: true, force: true });
let pages = 0;
let files = 0;
for await (const file of walk(SRC)) {
  const relPath = relative(SRC, file).split('\\').join('/');
  if (SKIP.some((r) => r.test(relPath))) continue;
  const outPath = relPath.startsWith('_astro/') ? ASSET_DIR + relPath.slice('_astro/'.length) : relPath;
  const dest = join(OUT, outPath);
  await mkdir(dirname(dest), { recursive: true });
  if (relPath.endsWith('.html')) {
    await writeFile(dest, rewriteHtml(await readFile(file, 'utf8'), posix.dirname(relPath)));
    pages += 1;
  } else if (/\.css$/.test(relPath)) {
    // Stylesheets live in assets/, beside the fonts they load.
    await writeFile(dest, renameAssets(await readFile(file, 'utf8')).replaceAll('url(/assets/', 'url(./'));
  } else if (/\.(js|json|webmanifest)$/.test(relPath)) {
    let text = renameAssets(await readFile(file, 'utf8'));
    if (relPath.startsWith('_astro/') && relPath.endsWith('.js')) {
      text = text
        .replaceAll('"_astro/', '"./')
        .replaceAll("'_astro/", "'./")
        .replaceAll('`_astro/', '`./')
        .replace(/return\s*[`'"]\/[`'"]\s*\+\s*([a-zA-Z_$][\w$]*)/g, 'return $1');
    }
    await writeFile(dest, text);
  } else {
    await cp(file, dest);
  }
  files += 1;
}
await cp(join(ROOT, 'dist/demo-shim/shim.js'), join(OUT, 'demo/shim.js'));
// GitHub Pages: serve files as they are (no Jekyll), so folders such as assets/ are published untouched.
await writeFile(join(OUT, '.nojekyll'), '');
console.info(`Static site written to ${relative(ROOT, OUT)}/: ${pages} pages, ${files + 1} files.`);
