/**
 * Offline answers with no language model: quote the most relevant sentences from the
 * best-matching page. Used when no model is configured, and as the fallback whenever
 * the model fails, times out or declines.
 */
import type { Hit } from './bm25';
import { tokenize, type Lang } from './text';

const MAX_CHARS = 420;

function sentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?।])\s+(?=[A-Z0-9"“(•]|\p{Script=Devanagari})/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
}

/**
 * A fact sheet is one fact per line. Return only the lines the question asks about
 * ("Class V" from the fee list), or the whole sheet when the question is general.
 */
function factLines(text: string, queryTokens: string[]): string {
  const lines = text.split('\n');
  const lineTokens = lines.map((l) => new Set(tokenize(l)));
  // A token is specific when it picks out a few lines, not most of the sheet.
  const specific = [...new Set(queryTokens)].filter((t) => {
    const n = lineTokens.filter((s) => s.has(t)).length;
    return n > 0 && n <= Math.min(3, Math.floor(lines.length / 2));
  });
  const hasHeader = lines[0]!.endsWith(':');
  const picked = lines.filter((_, i) => (!hasHeader || i > 0) && specific.some((t) => lineTokens[i]!.has(t)));
  if (!picked.length) return text;
  return [...(hasHeader ? [lines[0]!] : []), ...picked].join('\n');
}

export function extractiveAnswer(queryTokens: string[], hits: Hit[], lang: Lang): string {
  const top = hits[0];
  if (!top) return '';
  const lead =
    lang === 'hi' ? `"${top.doc.title}" पेज पर यह जानकारी दी गई है (अंग्रेज़ी में):` : `From the "${top.doc.title}" page:`;
  if (top.doc.id.startsWith('fact:')) return `${lead}\n${factLines(top.doc.text, queryTokens)}`;

  const wanted = new Set(queryTokens);
  const parts = sentences(top.doc.text);
  const scored = parts.map((s, i) => {
    const toks = tokenize(s);
    let score = 0;
    for (const t of new Set(toks)) if (wanted.has(t)) score += 1;
    // Prefer sentences that carry facts (numbers, amounts, times).
    if (/\d/.test(s)) score += 0.25;
    return { s, i, score };
  });
  const best = scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.i - b.i);
  const picked: typeof best = [];
  let length = 0;
  for (const item of best) {
    if (length + item.s.length > MAX_CHARS && picked.length) break;
    picked.push(item);
    length += item.s.length;
    if (picked.length >= 3) break;
  }
  if (!picked.length) picked.push(...scored.slice(0, 2));
  let body = picked
    .sort((a, b) => a.i - b.i)
    .map((x) => x.s)
    .join(' ');
  if (body.length > MAX_CHARS + 120) body = `${body.slice(0, MAX_CHARS).replace(/\s+\S*$/, '')}…`;
  return `${lead}\n${body}`;
}
