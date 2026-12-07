#!/usr/bin/env node
/**
 * Gives Prism every page of the built website.
 *
 * Reads dist/client/prism/kb-base.json (facts, FAQs, notices, news: see src/lib/ai/kb.ts), then every
 * built page in dist/client, takes the text of each page's <main>, splits it at its headings (and at each
 * question of an FAQ list), and writes the lot to dist/client/prism/kb.json. The Node server and the
 * static GitHub Pages build both answer from that file, so Prism knows whatever the site says.
 *
 * Runs after `astro build` (see package.json). Parts of a page can opt out with data-kb="skip".
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = process.argv[2] ?? join(ROOT, 'dist/client');
const MAX_CHUNK = 1600;
const MIN_SECTION = 40;

/** Pages Prism should not quote: lists covered by the base documents, and pages with no content. */
const SKIP_PAGES = [
  /^\/404\/$/,
  /^\/admin\//,
  /^\/prism\/kb/,
  /^\/admissions\/enquiry\/thank-you\/$/,
  /^\/news\//,
  /^\/notices\//,
  /^\/parents\/faq\//,
];
/** Elements whose text is never knowledge. */
const SKIP_TAGS = new Set([
  'h1',
  'script',
  'style',
  'svg',
  'noscript',
  'template',
  'form',
  'button',
  'select',
  'nav',
  'canvas',
  'iframe',
  'video',
]);
const VOID = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);
const BLOCK = new Set([
  'p',
  'li',
  'dd',
  'tr',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'div',
  'section',
  'article',
  'figcaption',
  'blockquote',
  'details',
  'ul',
  'ol',
  'dl',
  'table',
  'header',
  'footer',
  'aside',
  'figure',
]);

const ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  middot: '·',
  rarr: '→',
  times: '×',
};
export function decode(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Reads one attribute from a tag's attribute string. Returns null when absent, '' when present with no value. */
const attr = (attrs, name) => {
  for (const m of attrs.matchAll(/([^\s=]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    if (m[1].toLowerCase() === name) return m[3] ?? m[4] ?? m[5] ?? '';
  }
  return null;
};

const tidy = (s) =>
  s
    .replace(/[ \t\f\v\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/**
 * Splits one page's <main> HTML into sections: [{ heading, anchor, text }].
 * A heading (h2 to h4) or an FAQ question (<summary>) starts a section.
 */
export function sectionsFromHtml(mainHtml) {
  const sections = [];
  let current = { heading: null, anchor: null, text: '' };
  let outer = { heading: null, anchor: null }; // the last h2/h3, to continue after an FAQ item
  const stack = []; // { tag, skip, id }
  let skipDepth = 0;
  let capture = null; // collecting heading text: { tag, text, anchor }

  const flush = () => {
    const text = tidy(current.text);
    if (text.length >= MIN_SECTION) sections.push({ heading: current.heading, anchor: current.anchor, text });
    else if (text && sections.length > 0 && !current.heading) sections.at(-1).text += `\n${text}`;
  };
  const nearestId = () => {
    for (let i = stack.length - 1; i >= 0; i -= 1) if (stack[i].id) return stack[i].id;
    return null;
  };
  const write = (s) => {
    if (skipDepth > 0) return;
    if (capture) capture.text += s;
    else current.text += s;
  };

  const re =
    /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s=>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  for (const m of mainHtml.matchAll(re)) {
    const [, closing, rawTag, attrs = '', selfClosing, text] = m;
    if (text !== undefined) {
      write(decode(text));
      continue;
    }
    if (!rawTag) continue; // comment
    const tag = rawTag.toLowerCase();
    if (!closing) {
      if (VOID.has(tag) || selfClosing) {
        if (tag === 'br') write('\n');
        continue;
      }
      const skip =
        SKIP_TAGS.has(tag) ||
        attr(attrs, 'data-kb') === 'skip' ||
        attr(attrs, 'aria-hidden') === 'true' ||
        attr(attrs, 'hidden') !== null;
      stack.push({ tag, skip, id: attr(attrs, 'id') });
      if (skip) {
        skipDepth += 1;
        continue;
      }
      if (skipDepth > 0) continue;
      if (/^h[2-4]$/.test(tag) || tag === 'summary') {
        capture = { tag, text: '', anchor: attr(attrs, 'id') ?? nearestId() };
      } else if (tag === 'td' || tag === 'th') {
        write(' | ');
      }
      continue;
    }
    // Closing tag: pop to the matching element.
    let idx = -1;
    for (let i = stack.length - 1; i >= 0; i -= 1)
      if (stack[i].tag === tag) {
        idx = i;
        break;
      }
    if (idx === -1) continue;
    const popped = stack.splice(idx);
    for (const e of popped) if (e.skip) skipDepth -= 1;
    if (popped[0].skip || skipDepth > 0) continue;
    if (capture && capture.tag === tag) {
      const heading = tidy(capture.text).replace(/\s+/g, ' ');
      const anchor = capture.anchor;
      capture = null;
      if (heading) {
        flush();
        current = { heading, anchor, text: '' };
        if (tag !== 'summary' && tag !== 'h4') outer = { heading, anchor };
      }
      continue;
    }
    if (tag === 'details') {
      flush();
      current = { heading: outer.heading, anchor: outer.anchor, text: '' };
      continue;
    }
    if (tag === 'dt') write(': ');
    else if (BLOCK.has(tag) || tag === 'td' || tag === 'th') write(tag === 'td' || tag === 'th' ? ' ' : '\n');
  }
  flush();
  return sections;
}

function chunk(text) {
  if (text.length <= MAX_CHUNK) return [text];
  const out = [];
  let cur = '';
  for (const para of text.split(/\n+/)) {
    if (cur && cur.length + para.length + 1 > MAX_CHUNK) {
      out.push(cur);
      cur = '';
    }
    cur = cur ? `${cur}\n${para}` : para;
  }
  if (cur) out.push(cur);
  return out;
}

export function pageDocs(path, html) {
  // The browser title ("School Uniform"), not the display heading ("Elegance and cosiness"): it names the
  // page in the words people search with.
  const docTitle = /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.split(' | ')[0];
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1];
  const pageTitle = tidy(decode((docTitle || h1 || path).replace(/<[^>]+>/g, ' '))).replace(/\s+/g, ' ');
  const main = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1];
  if (!main) return [];
  const boostAttr = /<main\b[^>]*data-kb-boost="([\d.]+)"/i.exec(html)?.[1];
  const boost = boostAttr ? Number(boostAttr) : 1;
  const docs = [];
  sectionsFromHtml(main).forEach((s, i) => {
    const title = s.heading ? `${s.heading} · ${pageTitle}` : pageTitle;
    const url = s.anchor ? `${path}#${s.anchor}` : path;
    chunk(s.text).forEach((text, j) =>
      docs.push({ id: `page:${path}:${i}:${j}`, title, url, text, ...(boost !== 1 ? { boost } : {}) }),
    );
  });
  return docs;
}

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

async function main() {
  const basePath = join(DIST, 'prism/kb-base.json');
  const base = JSON.parse(await readFile(basePath, 'utf8'));
  const docs = [...base.docs];
  let pages = 0;
  for await (const file of walk(DIST)) {
    if (!file.endsWith('index.html')) continue;
    const path = `/${relative(DIST, file)
      .split('\\')
      .join('/')
      .replace(/index\.html$/, '')}`;
    if (SKIP_PAGES.some((r) => r.test(path))) continue;
    const found = pageDocs(path, await readFile(file, 'utf8'));
    if (found.length) pages += 1;
    docs.push(...found);
  }
  await writeFile(join(DIST, 'prism/kb.json'), JSON.stringify({ ...base, docs }));
  console.info(
    `Prism knowledge: ${base.docs.length} base documents + ${docs.length - base.docs.length} sections from ${pages} pages.`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
