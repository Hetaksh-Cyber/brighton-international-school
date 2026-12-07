/**
 * Static copy (GitHub Pages, previews): answers the website's two API calls inside the browser, so the
 * site runs from static files with no server. Prism runs the same engine as the server in offline
 * mode (search plus quoting, no model, no key). Enquiries are never sent anywhere.
 */
import { Bm25Index } from '~/lib/ai/bm25';
import { answer, type ChatRequest, type EngineDeps } from '~/lib/ai/engine';
import type { KbDoc } from '~/lib/ai/bm25';
import type { AssistantSettings } from '~/lib/ai/settings';
import type { ChatReply } from '~/lib/ai/types';

type DemoKb = AssistantSettings & { docs: KbDoc[] };

const script = document.currentScript as HTMLScriptElement | null;
const base = new URL('.', script?.src ?? location.href); // .../demo/
const root = new URL('..', base); // site root of the static copy
/** "folders": links end in a folder (GitHub Pages); "files": links name index.html. */
const folderLinks = script?.dataset['links'] === 'folders';
const realFetch = window.fetch.bind(window);
let deps: Promise<EngineDeps> | null = null;

function loadDeps(): Promise<EngineDeps> {
  deps ??= realFetch(new URL('prism/kb.json', root))
    .then((res) => {
      if (!res.ok) throw new Error(`kb.json: HTTP ${res.status}`);
      return res.json() as Promise<DemoKb>;
    })
    .then(({ docs, ...settings }) => ({ index: new Bm25Index(docs), provider: null, ...settings }))
    .catch((err: unknown) => {
      deps = null;
      throw err;
    });
  return deps;
}

/** Site paths like /admissions/fees/ become links to the demo's own files. */
function demoHref(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const [pathname = '/', hash] = path.split('#');
  const file = pathname.endsWith('/') && !folderLinks ? `${pathname}index.html` : pathname;
  return new URL(file.slice(1), root).href + (hash ? `#${hash}` : '');
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

async function chat(init?: RequestInit): Promise<Response> {
  let req: ChatRequest;
  try {
    req = JSON.parse(String(init?.body ?? '')) as ChatRequest;
  } catch {
    return json({ error: 'Bad request' }, 400);
  }
  if (typeof req.message !== 'string') return json({ error: 'Bad request' }, 400);
  const reply: ChatReply = await answer(req, await loadDeps());
  return json({ ...reply, sources: reply.sources.map((s) => ({ ...s, url: demoHref(s.url) })) });
}

window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href);
  if (url.pathname.endsWith('/api/chat/')) return chat(init);
  if (url.pathname.endsWith('/api/enquiry/')) {
    const phone = await loadDeps().then(
      (d) => d.office.phone,
      () => '',
    );
    return json(
      {
        error: `This is a demo copy of the website, so nothing was sent.${phone ? ` To reach the admissions office, call ${phone}.` : ''}`,
      },
      503,
    );
  }
  return realFetch(input, init);
};
