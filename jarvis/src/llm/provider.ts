/**
 * Pluggable text-generation interface. Tools that write prose (drafts, letters,
 * summaries, advice) depend only on this — never on a concrete provider.
 */
export interface GenerateOptions {
  system: string;
  prompt: string;
  maxTokens?: number;
}

export interface LLMProvider {
  readonly name: string;
  /** True when the provider can actually call out (e.g. key present). */
  readonly available: boolean;
  generate(opts: GenerateOptions): Promise<string>;
}
