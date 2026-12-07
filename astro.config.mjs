// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';
import { unified } from '@astrojs/markdown-remark';
import { legacyRedirects } from './src/lib/redirects.mjs';
import { rehypeLegacyDocs } from './src/lib/legacy-docs.mjs';

// SITE_URL is the public address once the school points its domain here.
const site = process.env.SITE_URL ?? 'https://brightoninternational.in';
const siteUrl = new URL(site);
const bareHost = siteUrl.hostname.replace(/^www\./, '');

export default defineConfig({
  site,
  trailingSlash: 'always',
  // Every page is pre-rendered to static HTML. Only /api/* runs on the server.
  output: 'static',
  adapter: node({ mode: 'standalone' }),
  integrations: [sitemap({ filter: (page) => !page.includes('/admin/') })],
  redirects: legacyRedirects,
  security: {
    checkOrigin: true,
    // Behind a reverse proxy, trust X-Forwarded-Host/Proto only for the site's own domain, so the
    // origin check sees https://<domain> and form posts are accepted.
    allowedDomains: [bareHost, `www.${bareHost}`].map((hostname) => ({
      hostname,
      protocol: siteUrl.protocol.replace(':', ''),
    })),
    // Content Security Policy as a <meta> tag on every page, with hashes for Astro's own scripts and styles.
    // frame-ancestors and the other headers that can't go in a <meta> tag are set by the reverse proxy (HANDOVER.md).
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data: https://i.ytimg.com",
        "font-src 'self'",
        "connect-src 'self'",
        'frame-src https://www.google.com https://www.youtube-nocookie.com',
        "form-action 'self'",
        "base-uri 'self'",
        "object-src 'none'",
      ],
    },
  },
  build: { inlineStylesheets: 'auto' },
  image: { responsiveStyles: true },
  // No code blocks in school content; Shiki's inline styles would conflict with the CSP.
  markdown: { syntaxHighlight: false, processor: unified({ rehypePlugins: [rehypeLegacyDocs] }) },
});
