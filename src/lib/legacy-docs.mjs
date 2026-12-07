// Documents (PDFs etc.) that the old site hosts under /wp-content/uploads/.
// scripts/fetch-legacy-assets.mjs copies them into public/wp-content/uploads/ with the same
// path, so old links shared on WhatsApp or printed on circulars keep working after the switch.
// Until a file has been copied, links keep pointing at the old site.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const OLD_PREFIX = 'https://brightoninternational.in/wp-content/uploads/';
const publicDir = join(process.cwd(), 'public');

/**
 * @param {string} href
 * @returns {string}
 */
export function docHref(href) {
  if (!href.startsWith(OLD_PREFIX)) return href;
  const rel = decodeURI(href.slice(OLD_PREFIX.length));
  return existsSync(join(publicDir, 'wp-content', 'uploads', rel)) ? `/wp-content/uploads/${rel}` : href;
}

/** Rehype plugin: apply docHref to every link in Markdown content. */
export function rehypeLegacyDocs() {
  /** @param {any} node */
  const walk = (node) => {
    if (node.type === 'element' && node.tagName === 'a' && typeof node.properties?.href === 'string') {
      node.properties.href = docHref(node.properties.href);
    }
    node.children?.forEach(walk);
  };
  return walk;
}
