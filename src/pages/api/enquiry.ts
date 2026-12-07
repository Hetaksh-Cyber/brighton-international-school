import type { APIRoute } from 'astro';
import { looksLikeSpam, parseEnquiry } from '~/lib/enquiry';
import { saveEnquiry } from '~/lib/server/store';
import { clientKey, createRateLimiter } from '~/lib/server/rate-limit';

export const prerender = false;

const limiter = createRateLimiter(5, 10 * 60 * 1000);
const THANK_YOU = '/admissions/enquiry/thank-you/';
const FORM = '/admissions/enquiry/';

async function readBody(request: Request): Promise<{ data: Record<string, unknown>; isForm: boolean }> {
  const type = request.headers.get('content-type') ?? '';
  if (type.includes('application/json')) {
    const json: unknown = await request.json();
    return { data: json && typeof json === 'object' ? (json as Record<string, unknown>) : {}, isForm: false };
  }
  const form = await request.formData();
  const data: Record<string, unknown> = {};
  for (const [k, v] of form) if (typeof v === 'string') data[k] = v;
  return { data, isForm: true };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

export const POST: APIRoute = async ({ request, clientAddress, redirect }) => {
  if (!limiter.take(clientKey(request, clientAddress))) {
    return json({ ok: false, error: 'Too many enquiries from this connection. Please call the school office.' }, 429);
  }

  let body: Awaited<ReturnType<typeof readBody>>;
  try {
    body = await readBody(request);
  } catch {
    return json({ ok: false, error: 'Could not read the form.' }, 400);
  }

  // Quietly accept spam so bots get no signal, but store nothing.
  if (looksLikeSpam(body.data)) return body.isForm ? redirect(THANK_YOU, 303) : json({ ok: true });

  const parsed = parseEnquiry(body.data);
  if (!parsed.ok) {
    return body.isForm ? redirect(`${FORM}?error=1`, 303) : json({ ok: false, errors: parsed.errors }, 422);
  }

  try {
    await saveEnquiry(parsed.data);
  } catch (err) {
    console.error(`[enquiry] could not save: ${(err as Error).message}`);
    return body.isForm
      ? redirect(`${FORM}?error=server`, 303)
      : json({ ok: false, error: 'Could not save your enquiry. Please call the school office.' }, 500);
  }
  return body.isForm ? redirect(THANK_YOU, 303) : json({ ok: true });
};

export const ALL: APIRoute = () => json({ ok: false, error: 'Method not allowed' }, 405);
