/**
 * Chooses the language model from environment variables. See .env.example and HANDOVER.md.
 *
 *   AI_PROVIDER=anthropic   Claude (needs ANTHROPIC_API_KEY)
 *   AI_PROVIDER=openai      any OpenAI-compatible server, e.g. Ollama (needs OPENAI_BASE_URL)
 *   AI_PROVIDER=none        offline mode: answers quote the website, no model and no cost
 *
 * Without AI_PROVIDER, Claude is used if ANTHROPIC_API_KEY is set, then OPENAI_BASE_URL,
 * then offline mode.
 */
import { anthropicProvider, type Effort } from './providers/anthropic';
import { openAiCompatibleProvider } from './providers/openai-compatible';
import type { Provider } from './types';

type Env = Record<string, string | undefined>;

const EFFORTS = new Set(['low', 'medium', 'high']);

export function providerFromEnv(env: Env = process.env): Provider | null {
  const choice = (env['AI_PROVIDER'] ?? '').trim().toLowerCase();
  const anthropicKey = env['ANTHROPIC_API_KEY']?.trim();
  const openaiBase = env['OPENAI_BASE_URL']?.trim();

  const pick = choice || (anthropicKey ? 'anthropic' : openaiBase ? 'openai' : 'none');

  if (pick === 'anthropic') {
    if (!anthropicKey) throw new Error('AI_PROVIDER=anthropic needs ANTHROPIC_API_KEY');
    const effortRaw = (env['ANTHROPIC_EFFORT'] ?? 'low').trim().toLowerCase();
    return anthropicProvider({
      apiKey: anthropicKey,
      model: env['ANTHROPIC_MODEL']?.trim() || 'claude-opus-5-5',
      effort: EFFORTS.has(effortRaw) ? (effortRaw as Effort) : undefined,
      fallbacks: env['ANTHROPIC_FALLBACKS'] !== '0',
    });
  }
  if (pick === 'openai' || pick === 'ollama') {
    const baseUrl = openaiBase || 'http://localhost:11434/v1';
    return openAiCompatibleProvider({
      baseUrl,
      model: env['OPENAI_MODEL']?.trim() || 'llama3.1:8b',
      apiKey: env['OPENAI_API_KEY']?.trim() || undefined,
    });
  }
  if (pick === 'none' || pick === 'offline') return null;
  throw new Error(`Unknown AI_PROVIDER "${choice}". Use anthropic, openai, ollama or none.`);
}
