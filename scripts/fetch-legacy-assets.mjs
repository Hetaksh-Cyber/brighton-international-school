#!/usr/bin/env node
/**
 * Copies photos and documents from the school's old WordPress site into this project,
 * so nothing depends on the old server after the domain moves.
 *
 *   npm run fetch-assets                 download everything that's missing
 *   npm run fetch-assets -- --dry-run    list what would be downloaded
 *   npm run check:legacy-urls            list old page addresses that have no new home
 *
 * Photos go to src/assets/legacy/<year>/<month>/<file> (originals replace the interim
 * WebP copies automatically). Documents (PDFs etc.) go to public/wp-content/uploads/...,
 * so the old document links keep working on the new site.
 */
import { createWriteStream } from 'node:fs';
import { mkdir, readdir, readFile, stat, rename, rm } from 'node:fs/promises';
import { dirname, join, relative, extname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OLD = process.env.LEGACY_ORIGIN ?? 'https://brightoninternational.in';
const UPLOADS = `${OLD}/wp-content/uploads/`;
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const args = new Set(process.argv.slice(2));
const DRY = args.has('--dry-run');
const CONCURRENCY = 4;

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else yield path;
  }
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** Every old upload the new site refers to, as paths relative to wp-content/uploads/. */
async function collectRefs() {
  const refs = new Set();
  const full = /https?:\/\/(?:www\.)?brightoninternational\.in\/wp-content\/uploads\/([^\s"'<>)\]]+)/g;
  const short = /(?<![\w/])((?:19|20)\d{2}\/\d{2}\/[^\s"'<>)\],]+\.(?:jpe?g|png|webp|gif|pdf))/gi;
  for (const base of ['src/content', 'src/data', 'src/pages', 'src/components']) {
    for await (const file of walk(join(ROOT, base))) {
      if (!/\.(md|ya?ml|astro|ts)$/.test(file)) continue;
      const text = await readFile(file, 'utf8');
      for (const m of text.matchAll(full)) refs.add(decodeURI(m[1]));
      for (const m of text.matchAll(short)) refs.add(m[1]);
    }
  }
  return [...refs].sort();
}

function targetFor(ref) {
  const ext = extname(ref).toLowerCase();
  return IMAGE_EXT.has(ext) ? join(ROOT, 'src/assets/legacy', ref) : join(ROOT, 'public/wp-content/uploads', ref);
}

async function download(ref) {
  const target = targetFor(ref);
  if (await exists(target)) return 'kept';
  if (DRY) return 'would download';
  const url = UPLOADS + ref.split('/').map(encodeURIComponent).join('/');
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(60_000),
        headers: { 'user-agent': 'school-site-migration/1.0' },
      });
      if (res.status === 404) return 'missing on old site';
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      await mkdir(dirname(target), { recursive: true });
      const tmp = `${target}.part`;
      await pipeline(Readable.fromWeb(res.body), createWriteStream(tmp));
      await rename(tmp, target);
      return 'downloaded';
    } catch (err) {
      await rm(`${target}.part`, { force: true });
      if (attempt === 3) return `failed (${err.message})`;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  return 'failed';
}

async function fetchAssets() {
  const refs = await collectRefs();
  console.info(`${refs.length} files referenced from the old site${DRY ? ' (dry run)' : ''}`);
  const results = {};
  let next = 0;
  async function worker() {
    while (next < refs.length) {
      const ref = refs[next++];
      const outcome = await download(ref);
      (results[outcome] ??= []).push(ref);
      if (outcome !== 'kept') console.info(`${outcome.padEnd(20)} ${relative(ROOT, targetFor(ref))}`);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.info('\nSummary:');
  for (const [outcome, list] of Object.entries(results)) console.info(`  ${outcome}: ${list.length}`);
  if (Object.keys(results).some((k) => k.startsWith('failed'))) process.exitCode = 1;
}

/** Compare every page and post on the old site with the new site's pages and redirects. */
async function checkUrls() {
  const { legacyRedirects } = await import('../src/lib/redirects.mjs');
  const built = new Set();
  const dist = join(ROOT, 'dist/client');
  if (!(await exists(dist))) throw new Error('Run "npm run build" first.');
  for await (const file of walk(dist)) {
    if (file.endsWith('index.html')) built.add(`/${relative(dist, dirname(file))}/`.replace(/\/+/g, '/'));
  }
  const missing = [];
  for (const type of ['pages', 'posts']) {
    for (let page = 1; ; page += 1) {
      const res = await fetch(`${OLD}/wp-json/wp/v2/${type}?per_page=100&page=${page}&_fields=link,status`, {
        signal: AbortSignal.timeout(30_000),
      });
      if (res.status === 400) break; // past the last page
      if (!res.ok) throw new Error(`${type}: HTTP ${res.status}`);
      const items = await res.json();
      if (!items.length) break;
      for (const { link } of items) {
        const path = new URL(link).pathname.replace(/\/?$/, '/');
        if (!built.has(path) && !legacyRedirects[path] && !legacyRedirects[path.replace(/\/$/, '')]) missing.push(path);
      }
      if (items.length < 100) break;
    }
  }
  if (missing.length) {
    console.info(
      `${missing.length} old addresses have no page or redirect yet:\n${missing.map((p) => `  ${p}`).join('\n')}`,
    );
    process.exitCode = 1;
  } else {
    console.info('Every old page and post has a new page or a redirect.');
  }
}

(args.has('--check-urls') ? checkUrls() : fetchAssets()).catch((err) => {
  console.error(err.message);
  process.exit(1);
});
