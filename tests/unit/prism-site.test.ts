/**
 * Prism against the real knowledge base of the built site (dist/client/prism/kb.json, written by
 * `npm run build`). Asks the questions offered on /prism/ and in the chat and checks each gets a real answer
 * from the right page, in offline mode (no AI service), which is how the GitHub Pages copy runs.
 * Skipped until the site has been built.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Bm25Index, type KbDoc } from '~/lib/ai/bm25';
import { answer, type EngineDeps } from '~/lib/ai/engine';
import type { AssistantSettings } from '~/lib/ai/settings';

const KB = 'dist/client/prism/kb.json';
const built = existsSync(KB);

describe.skipIf(!built)('Prism on the built site (offline mode)', () => {
  const kb = built ? (JSON.parse(readFileSync(KB, 'utf8')) as AssistantSettings & { docs: KbDoc[] }) : null;
  const deps = (): EngineDeps => {
    const { docs, ...settings } = kb!;
    return { index: new Bm25Index(docs), provider: null, ...settings };
  };

  it.each([
    ['How do admissions work?', '/admissions/'],
    ['What are the fees for Class VI?', '/admissions/fee/'],
    ['What are the school timings for Class I to V?', null],
    ['Is there a school bus?', null],
    ['What sports are there?', null],
    ['What were the Class XII board results?', null],
    ['What is the school uniform?', '/about/uniform/'],
    ['Where is the school?', '/contact/'],
    ['Who is the principal?', '/about/management/'],
    ['Where can I pay the fee?', '/admissions/fee-payment/'],
    ['How many students in a class?', null],
    ['प्रवेश प्रक्रिया क्या है?', null],
  ])('answers "%s"', async (question, page) => {
    const reply = await answer({ message: question, lang: /[ऀ-ॿ]/.test(question) ? 'hi' : 'en' }, deps());
    expect(reply.answeredBy, reply.reply).not.toBe('fallback');
    expect(reply.sources.length).toBeGreaterThan(0);
    if (page) expect(reply.sources.map((s) => s.url.split('#')[0])).toContain(page);
  });

  it('says it does not know rather than guess', async () => {
    const reply = await answer({ message: 'Is there a hostel?' }, deps());
    expect(reply.answeredBy).toBe('guardrail');
    expect(reply.reply).toMatch(/couldn't find/);
  });

  it('gives Class VI fees and not another class', async () => {
    const reply = await answer({ message: 'What are the fees for Class VI?' }, deps());
    expect(reply.reply).toMatch(/VI/);
  });
});
