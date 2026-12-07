/**
 * Sign-in for the website editor (/admin/). Starts GitHub OAuth for Decap CMS so the
 * site needs no third-party auth service. Needs GITHUB_OAUTH_CLIENT_ID and
 * GITHUB_OAUTH_CLIENT_SECRET (a GitHub OAuth app whose callback URL is
 * https://<domain>/api/cms-auth/callback/).
 */
import type { APIRoute } from 'astro';
import { randomBytes } from 'node:crypto';

export const prerender = false;

export const GET: APIRoute = ({ url, cookies }) => {
  const clientId = process.env['GITHUB_OAUTH_CLIENT_ID'];
  if (!clientId) return new Response('The website editor sign-in is not set up. See HANDOVER.md.', { status: 503 });

  const state = randomBytes(24).toString('base64url');
  cookies.set('cms_oauth_state', state, {
    httpOnly: true,
    secure: url.protocol === 'https:',
    sameSite: 'lax',
    path: '/api/cms-auth',
    maxAge: 600,
  });
  const authorize = new URL('https://github.com/login/oauth/authorize');
  authorize.searchParams.set('client_id', clientId);
  authorize.searchParams.set('redirect_uri', new URL('/api/cms-auth/callback/', url).href);
  // public_repo is enough for a public repository; set GITHUB_OAUTH_SCOPE=repo for a private one.
  authorize.searchParams.set('scope', process.env['GITHUB_OAUTH_SCOPE'] ?? 'repo');
  authorize.searchParams.set('state', state);
  return Response.redirect(authorize.href, 302);
};
