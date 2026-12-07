import { defineMiddleware } from 'astro:middleware';

/**
 * Security headers for responses rendered by the server (/api/*, robots.txt).
 * Pre-built pages are served as files and carry their policy in a <meta> tag;
 * the reverse proxy adds the same headers to them (see HANDOVER.md, section 4).
 */
const HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  // No Cross-Origin-Opener-Policy: the editor's GitHub sign-in popup needs window.opener.
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  if (context.isPrerendered) return response;
  for (const [name, value] of Object.entries(HEADERS)) {
    if (!response.headers.has(name)) response.headers.set(name, value);
  }
  return response;
});
