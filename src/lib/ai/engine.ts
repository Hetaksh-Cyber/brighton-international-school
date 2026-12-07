/**
 * The assistant's answer pipeline, independent of Astro so it can be unit-tested:
 * guardrails, then retrieval, then the model (or the offline extractive answer),
 * then an output filter.
 */
import type { Bm25Index, Hit } from './bm25';
import {
  cannedReply,
  checkInput,
  filterOutput,
  MAX_HISTORY_TURNS,
  MAX_MESSAGE_CHARS,
  type OfficeContact,
  type OutputPolicy,
} from './guardrails';
import { extractiveAnswer } from './extractive';
import { systemPrompt, userTurn, type PromptContext } from './prompt';
import { analyseQuery, detectLang, queryTokens, type Lang } from './text';
import type { ChatAction, ChatMessage, ChatReply, Provider, Source } from './types';

export interface EngineDeps {
  index: Bm25Index;
  provider: Provider | null;
  office: OfficeContact;
  policy: OutputPolicy;
  prompt: Omit<PromptContext, 'today'>;
  /** Below this BM25 score the assistant says it doesn't know instead of guessing. */
  minScore?: number;
  timeoutMs?: number;
  now?: () => Date;
  /** Called when the model fails, with a description that holds no message content. */
  onProviderError?: (err: unknown) => void;
}

export interface ChatRequest {
  message: string;
  history?: ChatMessage[];
  /** Language chosen in the widget. When absent, it is detected from the message. */
  lang?: Lang | undefined;
}

const GREETING =
  /^(hi+|hello+|hey+|namaste|namaskar|good\s+(morning|afternoon|evening)|नमस्ते|नमस्कार|हेलो|हाय)[\s!.,]*$/iu;
const WHO_ARE_YOU =
  /^(who\s+are\s+you|what('?s|\s+is)\s+your\s+name|your\s+name|tum\s+kaun\s+ho|aap\s+kaun\s+ho|aapka\s+naam(\s+kya\s+hai)?|तुम\s+कौन\s+हो|आप\s+कौन\s+हैं|आपका\s+नाम(\s+क्या\s+है)?)[\s?!.,]*$/iu;
const THANKS = /^(thanks?|thank\s+you|thx|ok(ay)?|dhanyavad|shukriya|धन्यवाद|शुक्रिया|ठीक\s*है)[\s!.,]*$/iu;
const ADMISSION = /admission|admit|enquir|inquir|apply|seat|registration|प्रवेश|दाखिला|एडमिशन|dakhila|\bbest\b/iu;

function cleanHistory(history: ChatMessage[] = []): ChatMessage[] {
  const turns = history
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE_CHARS * 2) }))
    .slice(-MAX_HISTORY_TURNS * 2);
  // The model needs alternating turns that start with the user and end with the assistant.
  const out: ChatMessage[] = [];
  for (const m of turns) {
    if (out.length === 0 && m.role !== 'user') continue;
    if (out.at(-1)?.role === m.role) out[out.length - 1] = m;
    else out.push(m);
  }
  if (out.at(-1)?.role === 'user') out.pop();
  return out;
}

function sourcesFrom(hits: Hit[]): Source[] {
  const seen = new Set<string>();
  const out: Source[] = [];
  for (const h of hits) {
    if (seen.has(h.doc.url)) continue;
    seen.add(h.doc.url);
    out.push({ title: h.doc.title.split(' · ')[0]!, url: h.doc.url });
    if (out.length === 3) break;
  }
  return out;
}

function dontKnow(lang: Lang, office: OfficeContact): string {
  return lang === 'hi'
    ? `माफ़ कीजिए, मुझे वेबसाइट पर इसकी जानकारी नहीं मिली। कृपया स्कूल कार्यालय को ${office.phone} पर कॉल करें या ${office.email} पर ईमेल करें।`
    : `Sorry, I couldn't find that on the school's website. Please call the school office on ${office.phone} or email ${office.email}, and they will help.`;
}

export async function answer(req: ChatRequest, deps: EngineDeps): Promise<ChatReply> {
  const message = req.message ?? '';
  const lang: Lang = req.lang ?? detectLang(message);
  const actions: ChatAction[] = [];

  const verdict = checkInput(message);
  if (verdict.kind !== 'ok') {
    if (verdict.kind === 'self_harm' || verdict.kind === 'abuse') actions.push('call');
    return { reply: cannedReply(verdict.kind, lang, deps.office), sources: [], lang, actions, answeredBy: 'guardrail' };
  }

  const text = message.trim();
  if (GREETING.test(text) || WHO_ARE_YOU.test(text)) {
    const { assistantName, assistantNameHi, schoolName } = deps.prompt;
    const reply =
      lang === 'hi'
        ? `नमस्ते! मैं ${assistantNameHi} हूँ, ${schoolName} की वेबसाइट का सहायक। प्रवेश, फीस, बस, कक्षाओं के समय या स्कूल की किसी भी जानकारी के बारे में पूछिए।`
        : `Hello! I'm ${assistantName}, the website assistant for ${schoolName}. Ask me about admissions, fees, buses, school timings or anything else about the school.`;
    return { reply, sources: [], lang, actions, answeredBy: 'guardrail' };
  }
  if (THANKS.test(text)) {
    const reply =
      lang === 'hi'
        ? 'आपका स्वागत है! कुछ और पूछना हो तो बताइए।'
        : "You're welcome! Ask me anything else about the school.";
    return { reply, sources: [], lang, actions, answeredBy: 'guardrail' };
  }

  if (ADMISSION.test(text)) actions.push('enquiry');

  const history = cleanHistory(req.history);
  const analysis = analyseQuery(text);
  let tokens = analysis.tokens;
  let hits = deps.index.search(tokens, 4);
  const minScore = deps.minScore ?? 3;
  // A short follow-up ("and for class 5?") borrows words from the previous question.
  if ((hits[0]?.score ?? 0) < minScore) {
    const previous = [...history].reverse().find((m) => m.role === 'user');
    if (previous) {
      tokens = [...tokens, ...queryTokens(previous.content)];
      hits = deps.index.search(tokens, 4);
    }
  }

  if (!hits.length || hits[0]!.score < minScore) {
    if (!actions.includes('enquiry')) actions.push('call');
    return { reply: dontKnow(lang, deps.office), sources: [], lang, actions, answeredBy: 'guardrail' };
  }

  const sources = sourcesFrom(hits);
  const offline = (): ChatReply => ({
    reply: extractiveAnswer(tokens, hits, lang),
    sources: sources.slice(0, 1),
    lang,
    actions,
    answeredBy: 'extractive',
  });

  if (!deps.provider) {
    // Without a model nothing can judge relevance, so a question with a key word the
    // website never uses (e.g. "hostel") gets "I don't know" rather than a loose match.
    if (analysis.checkWords.some((w) => !deps.index.has(w))) {
      if (!actions.includes('enquiry')) actions.push('call');
      return { reply: dontKnow(lang, deps.office), sources: [], lang, actions, answeredBy: 'guardrail' };
    }
    return offline();
  }

  const now = deps.now?.() ?? new Date();
  const today = now.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
  try {
    const result = await deps.provider.generate({
      system: systemPrompt({ ...deps.prompt, today }),
      messages: [...history, { role: 'user', content: userTurn(text, hits, lang) }],
      signal: AbortSignal.timeout(deps.timeoutMs ?? 30_000),
    });
    if (!result) return offline();
    return { reply: filterOutput(result, deps.policy), sources, lang, actions, answeredBy: deps.provider.name };
  } catch (err) {
    deps.onProviderError?.(err);
    return offline();
  }
}
