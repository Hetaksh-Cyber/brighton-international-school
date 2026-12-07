/** GitHub OAuth callback for the website editor. Hands the token to Decap CMS in the opener window. */
import type { APIRoute } from 'astro';
import { timingSafeEqual } from 'node:crypto';

export const prerender = false;

function page(status: 'success' | 'error', content: Record<string, string>, origin: string): Response {
  // JSON.stringify output is safe inside a script once "<" is escaped.
  const payload = JSON.stringify(content).replace(/</g, '\\u003c');
  const target = JSON.stringify(origin);
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Signing in…</title></head><body><p>Signing in…</p><script>
(function () {
  var target = ${target};
  function receive(e) {
    if (e.origin !== target) return;
    window.opener.postMessage('authorization:github:${status}:' + JSON.stringify(${payload}), target);
    window.removeEventListener('message', receive);
  }
  window.addEventListener('message', receive);
  window.opener && window.opener.postMessage('authorizing:github', target);
})();
</script></body></html>`;
  return new Response(html, {
    status: status === 'success' ? 200 : 400,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
    },
  });
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const GET: APIRoute = async ({ url, cookies }) => {
  const origin = url.origin;
  const clientId = process.env['GITHUB_OAUTH_CLIENT_ID'];
  const clientSecret = process.env['GITHUB_OAUTH_CLIENT_SECRET'];
  if (!clientId || !clientSecret) return page('error', { message: 'Editor sign-in is not set up.' }, origin);

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state') ?? '';
  const expected = cookies.get('cms_oauth_state')?.value ?? '';
  cookies.delete('cms_oauth_state', { path: '/api/cms-auth' });
  if (!code || !expected || !same(state, expected))
    return page('error', { message: 'Sign-in expired. Please try again.' }, origin);

  try {
    const res = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json()) as { access_token?: string; error_description?: string };
    if (!body.access_token)
      return page('error', { message: body.error_description ?? 'GitHub did not sign you in.' }, origin);
    return page('success', { token: body.access_token, provider: 'github' }, origin);
  } catch {
    return page('error', { message: 'Could not reach GitHub. Please try again.' }, origin);
  }
};
