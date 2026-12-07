/**
 * Any server that speaks the OpenAI-style /chat/completions protocol. This is the
 * "run it ourselves" option: Ollama on the school's own machine (free, private) works
 * out of the box, and so do hosted services that use the same protocol.
 */
import type { GenerateInput, Provider } from '../types';

export interface OpenAiCompatibleOptions {
  /** For example http://localhost:11434/v1 for Ollama. */
  baseUrl: string;
  model: string;
  apiKey?: string | undefined;
  maxTokens?: number;
}

interface CompletionResponse {
  choices?: { message?: { content?: string | null }; finish_reason?: string | null }[];
}

export function openAiCompatibleProvider(opts: OpenAiCompatibleOptions): Provider {
  const url = `${opts.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  return {
    name: `openai-compatible:${opts.model}`,
    async generate({ system, messages, signal }: GenerateInput) {
      const res = await fetch(url, {
        method: 'POST',
        signal,
        headers: {
          'content-type': 'application/json',
          ...(opts.apiKey ? { authorization: `Bearer ${opts.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: opts.model,
          temperature: 0.2,
          max_tokens: opts.maxTokens ?? 600,
          stream: false,
          messages: [{ role: 'system', content: system }, ...messages],
        }),
      });
      if (!res.ok) throw new Error(`Model server answered ${res.status}`);
      const body = (await res.json()) as CompletionResponse;
      const choice = body.choices?.[0];
      if (choice?.finish_reason === 'content_filter') return null;
      const text = choice?.message?.content?.trim();
      return text || null;
    },
  };
}
