import type { APIRoute } from 'astro';
import { ask } from '~/lib/ai/server';
import type { ChatMessage } from '~/lib/ai/types';
import { clientKey, createRateLimiter } from '~/lib/server/rate-limit';

export const prerender = false;

// 20 questions a minute and 200 an hour per connection keeps costs bounded if someone scripts the endpoint.
const perMinute = createRateLimiter(20, 60 * 1000);
const perHour = createRateLimiter(200, 60 * 60 * 1000);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

function asHistory(value: unknown): ChatMessage[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (m): m is ChatMessage =>
        !!m &&
        typeof m === 'object' &&
        ((m as ChatMessage).role === 'user' || (m as ChatMessage).role === 'assistant') &&
        typeof (m as ChatMessage).content === 'string',
    )
    .slice(-12);
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const key = clientKey(request, clientAddress);
  if (!perMinute.take(key) || !perHour.take(key)) {
    return json({ error: 'You are sending messages too quickly. Please wait a minute and try again.' }, 429);
  }
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) {
    return json({ error: 'Send JSON.' }, 415);
  }
  const raw = await request.text();
  if (raw.length > 20_000) return json({ error: 'Request too large.' }, 413);

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid JSON.' }, 400);
  }
  const message = typeof body['message'] === 'string' ? body['message'] : '';
  const lang = body['lang'] === 'hi' || body['lang'] === 'en' ? body['lang'] : undefined;

  try {
    // Message content is never logged.
    return json(await ask({ message, history: asHistory(body['history']), lang }));
  } catch (err) {
    console.error(`[assistant] failed: ${(err as Error).name}: ${(err as Error).message}`);
    return json({ error: 'The assistant is not available right now. Please call the school office.' }, 503);
  }
};
