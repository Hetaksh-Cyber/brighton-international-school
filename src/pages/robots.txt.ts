import type { APIRoute } from 'astro';

/** Built from SITE_URL so a staging build points at its own sitemap. Set NOINDEX=1 to block all crawling. */
export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL('/sitemap-index.xml', site).href;
  const body =
    process.env['NOINDEX'] === '1'
      ? 'User-agent: *\nDisallow: /\n'
      : [
          'User-agent: *',
          'Disallow: /admin/',
          'Disallow: /api/',
          'Disallow: /admissions/enquiry/thank-you/',
          '',
          `Sitemap: ${sitemap}`,
          '',
        ].join('\n');
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
