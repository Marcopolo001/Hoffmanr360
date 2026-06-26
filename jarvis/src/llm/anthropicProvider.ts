import type { GenerateOptions, LLMProvider } from './provider.js';
import { logger } from '../logger.js';

/**
 * Anthropic-backed provider (Claude). Optional — only used when
 * JARVIS_LLM_PROVIDER=anthropic and ANTHROPIC_API_KEY is set. The SDK is
 * imported lazily so the package isn't required for the local-first MVP.
 *
 * On any failure it throws; the factory wires a local fallback so Jarvis keeps
 * working even if the API is unreachable.
 */
export class AnthropicProvider implements LLMProvider {
  readonly name = 'anthropic';
  readonly available: boolean;
  private client: unknown;

  constructor(
    private apiKey: string | undefined,
    private model: string,
  ) {
    this.available = Boolean(apiKey);
  }

  private async getClient(): Promise<any> {
    if (this.client) return this.client;
    // Lazy, optional dependency.
    const mod: any = await import('@anthropic-ai/sdk').catch(() => {
      throw new Error('@anthropic-ai/sdk is not installed. Run: npm install @anthropic-ai/sdk');
    });
    const Anthropic = mod.default ?? mod.Anthropic;
    this.client = new Anthropic({ apiKey: this.apiKey });
    return this.client;
  }

  async generate({ system, prompt, maxTokens = 1500 }: GenerateOptions): Promise<string> {
    const client = await this.getClient();
    const response = await client.messages.create({
      model: this.model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = (response.content ?? [])
      .filter((b: any) => b.type === 'text')
      .map((b: any) => b.text)
      .join('')
      .trim();

    if (!text) {
      logger.warn('anthropic returned no text', { stop_reason: response.stop_reason });
      throw new Error('empty response from model');
    }
    return text;
  }
}
