/** Wires the assistant to the website's content and settings. Built once per server process. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Bm25Index, type KbDoc } from './bm25';
import { describeAnthropicError } from './providers/anthropic';
import { providerFromEnv } from './config';
import { answer, type ChatRequest, type EngineDeps } from './engine';
import { buildBaseKnowledge } from './kb';
import { assistantSettings } from './settings';
import type { ChatReply } from './types';

let depsPromise: Promise<EngineDeps> | null = null;

/**
 * The full knowledge base (base documents plus every page of the built site) that scripts/build-kb.mjs
 * writes after `astro build`. In `astro dev` there is no build yet, so Prism falls back to the base
 * documents and says so in the log.
 */
async function loadKnowledge(): Promise<KbDoc[]> {
  const candidates = [
    process.env['PRISM_KB_PATH'],
    join(process.cwd(), 'dist/client/prism/kb.json'),
    new URL('../client/prism/kb.json', import.meta.url).pathname,
    new URL('../../client/prism/kb.json', import.meta.url).pathname,
  ].filter((p): p is string => Boolean(p));
  for (const path of candidates) {
    try {
      const { docs } = JSON.parse(await readFile(path, 'utf8')) as { docs: KbDoc[] };
      if (Array.isArray(docs) && docs.length > 0) return docs;
    } catch {
      // Try the next place.
    }
  }
  console.warn('[assistant] prism/kb.json not found (run npm run build); using base facts only.');
  return buildBaseKnowledge();
}

async function createDeps(): Promise<EngineDeps> {
  const docs = await loadKnowledge();
  const provider = providerFromEnv();
  console.info(`[assistant] ${docs.length} knowledge chunks, model: ${provider?.name ?? 'offline (no model)'}`);
  return {
    index: new Bm25Index(docs),
    provider,
    ...assistantSettings(process.env['SITE_URL'] ?? 'https://brightoninternational.in'),
    onProviderError: (err) =>
      console.warn(`[assistant] model call failed, answered offline instead: ${describeAnthropicError(err)}`),
  };
}

export async function ask(req: ChatRequest): Promise<ChatReply> {
  depsPromise ??= createDeps().catch((err: unknown) => {
    depsPromise = null;
    throw err;
  });
  return answer(req, await depsPromise);
}
