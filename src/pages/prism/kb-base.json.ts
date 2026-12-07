/**
 * Prism's base knowledge (facts, FAQs, knowledge entries, notices, news) and settings, published at
 * /prism/kb-base.json. After `astro build`, scripts/build-kb.mjs adds every page of the built site to it
 * and writes /prism/kb.json, which the server and the static (GitHub Pages) build both load.
 */
import type { APIRoute } from 'astro';
import { buildBaseKnowledge } from '~/lib/ai/kb';
import { assistantSettings } from '~/lib/ai/settings';

export const prerender = true;

export const GET: APIRoute = async ({ site }) =>
  Response.json({
    docs: await buildBaseKnowledge(),
    ...assistantSettings(site?.href ?? 'https://brightoninternational.in'),
  });
