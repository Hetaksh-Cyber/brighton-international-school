#!/usr/bin/env node
/**
 * Serves dist-pages/ the way GitHub Pages will: under a sub-folder (/brighton-site/ by default), folders
 * answered with their index.html, and 404.html for anything missing. For checking a Pages build locally.
 *   npm run build:pages && npm run preview:pages      then open http://localhost:4322/brighton-site/
 * Options: --base /name   --port N
 */
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../dist-pages', import.meta.url));
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const BASE = `/${arg('--base', 'brighton-site').replace(/^\/+|\/+$/g, '')}/`;
const PORT = Number(arg('--port', '4322'));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
};

function fileFor(urlPath) {
  if (!urlPath.startsWith(BASE)) return null;
  const rel = normalize(decodeURIComponent(urlPath.slice(BASE.length))).replace(/^(\.\.[/\\])+/, '');
  const full = join(ROOT, rel);
  if (!full.startsWith(ROOT)) return null;
  try {
    const st = statSync(full);
    if (st.isFile()) return full;
    if (st.isDirectory()) return statSync(join(full, 'index.html')).isFile() ? join(full, 'index.html') : null;
  } catch {
    return null;
  }
  return null;
}

createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  if (path === BASE.slice(0, -1)) {
    res.writeHead(301, { location: BASE }).end();
    return;
  }
  const file = fileFor(path);
  if (file && !file.endsWith('index.html') && path.endsWith('/')) {
    res.writeHead(404).end();
    return;
  }
  const found = file ?? join(ROOT, '404.html');
  res.writeHead(file ? 200 : 404, { 'content-type': TYPES[extname(found)] ?? 'application/octet-stream' });
  createReadStream(found).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.info(`GitHub Pages preview: http://localhost:${PORT}${BASE}`));
