/**
 * Claude, through Anthropic's official SDK. Server-side refusal fallback is on by default:
 * if the chosen model declines a request for policy reasons, the API re-runs it on
 * Anthropic's recommended fallback model inside the same call.
 */
import Anthropic from '@anthropic-ai/sdk';
import type { GenerateInput, Provider } from '../types';

export type Effort = 'low' | 'medium' | 'high';

export interface AnthropicOptions {
  apiKey: string;
  model: string;
  /** Effort for the reply. "low" suits short factual answers and keeps cost and latency down. Omit for models without effort. */
  effort?: Effort | undefined;
  /** Server-side refusal fallback ("fallbacks": "default"). Turn off for models that don't support it. */
  fallbacks?: boolean;
  maxTokens?: number;
  timeoutMs?: number;
}

export function anthropicProvider(opts: AnthropicOptions): Provider {
  const client = new Anthropic({ apiKey: opts.apiKey, maxRetries: 2, timeout: opts.timeoutMs ?? 25_000 });
  const useFallbacks = opts.fallbacks ?? true;

  return {
    name: `anthropic:${opts.model}`,
    async generate({ system, messages, signal }: GenerateInput) {
      const response = await client.beta.messages.create(
        {
          model: opts.model,
          max_tokens: opts.maxTokens ?? 2048,
          system,
          messages,
          ...(opts.effort ? { output_config: { effort: opts.effort } } : {}),
          ...(useFallbacks ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
        },
        { signal },
      );

      // The whole fallback chain declined: the caller answers from the website text instead.
      if (response.stop_reason === 'refusal') return null;

      const text = response.content
        .map((block) => (block.type === 'text' ? block.text : ''))
        .join('')
        .trim();
      return text || null;
    },
  };
}

/** Errors worth telling the operator about, without leaking request content into logs. */
export function describeAnthropicError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return 'Anthropic API key was rejected (401)';
  if (err instanceof Anthropic.RateLimitError) return 'Anthropic rate limit reached (429)';
  if (err instanceof Anthropic.APIConnectionTimeoutError) return 'Anthropic request timed out';
  if (err instanceof Anthropic.APIConnectionError) return 'Could not reach the Anthropic API';
  if (err instanceof Anthropic.APIError) return `Anthropic API error ${String(err.status)}`;
  return (err as Error)?.name ?? 'Unknown error';
}
