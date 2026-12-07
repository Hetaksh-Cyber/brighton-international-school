/**
 * Photos copied from the school's old website live in src/assets/legacy/<year>/<month>/<name>.
 * Content files refer to them by their old WordPress path (e.g. "2022/11/10.jpg"), so the
 * original files fetched later by scripts/fetch-legacy-assets.mjs drop straight in.
 * Photos staff upload through /admin/ go to src/assets/uploads/ and are referred to as "uploads/<name>".
 * Astro turns each one into responsive AVIF/WebP at build time.
 */
import type { ImageMetadata } from 'astro';

const files = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/{legacy,people,site,uploads}/**/*.{jpg,jpeg,png,webp,avif}',
  { eager: true },
);

const byKey = new Map<string, ImageMetadata>();
for (const [path, mod] of Object.entries(files)) {
  const key = path
    .replace(/^\/src\/assets\//, '')
    .replace(/^legacy\//, '')
    .replace(/\.[a-z]+$/i, '')
    .toLowerCase();
  // Prefer an original (jpg/png) over the interim webp copy if both exist.
  if (!byKey.has(key) || !path.endsWith('.webp')) byKey.set(key, mod.default);
}

function keyFor(ref: string): string {
  return ref
    .replace(/^https?:\/\/[^/]+\/wp-content\/uploads\//, '')
    .replace(/^\//, '')
    .replace(/^images\//, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .toLowerCase();
}

/** Look up a migrated photo by its old path. Returns undefined if it hasn't been copied yet. */
export function legacyImage(ref: string): ImageMetadata | undefined {
  return byKey.get(keyFor(ref));
}

/** The old site's URL for a photo, used as a fallback link and by the asset script. */
export function legacyUrl(ref: string): string {
  return `https://brightoninternational.in/wp-content/uploads/${ref}`;
}
