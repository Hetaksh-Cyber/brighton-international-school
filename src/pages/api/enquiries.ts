import type { APIRoute } from 'astro';
import { timingSafeEqual, createHash } from 'node:crypto';
import { readEnquiries, toCsv } from '~/lib/server/store';
import { clientKey, createRateLimiter } from '~/lib/server/rate-limit';

export const prerender = false;

const limiter = createRateLimiter(20, 15 * 60 * 1000);

function tokenMatches(given: string, expected: string): boolean {
  // Hash both sides so the comparison is constant-time whatever their lengths.
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

/** CSV export of admission enquiries for the school office. Needs ADMIN_TOKEN. */
export const GET: APIRoute = async ({ request, clientAddress }) => {
  const expected = process.env['ADMIN_TOKEN'];
  if (!expected || expected.length < 24) {
    return new Response('Export is switched off. Set ADMIN_TOKEN (24+ characters) to enable it.', { status: 503 });
  }
  if (!limiter.take(clientKey(request, clientAddress))) return new Response('Too many requests', { status: 429 });

  const auth = request.headers.get('authorization') ?? '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!given || !tokenMatches(given, expected)) {
    return new Response('Unauthorised', { status: 401, headers: { 'www-authenticate': 'Bearer' } });
  }

  const rows = await readEnquiries();
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(toCsv(rows), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="enquiries-${stamp}.csv"`,
      'cache-control': 'no-store',
    },
  });
};
