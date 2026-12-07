import type { Lang } from './text';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerateInput {
  system: string;
  messages: ChatMessage[];
  signal: AbortSignal;
}

/** A language model the assistant can call. Return null when the model declines to answer. */
export interface Provider {
  readonly name: string;
  generate(input: GenerateInput): Promise<string | null>;
}

export interface Source {
  title: string;
  url: string;
}

export type ChatAction = 'enquiry' | 'call';

export interface ChatReply {
  reply: string;
  sources: Source[];
  lang: Lang;
  actions: ChatAction[];
  /** Which engine wrote the reply: a provider name, "extractive" or "guardrail". */
  answeredBy: string;
}
