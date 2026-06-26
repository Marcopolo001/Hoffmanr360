import type { GenerateOptions, LLMProvider } from './provider.js';
import { LocalProvider } from './localProvider.js';
import { AnthropicProvider } from './anthropicProvider.js';
import { config } from '../config.js';
import { logger } from '../logger.js';

export type { LLMProvider, GenerateOptions } from './provider.js';

/**
 * A provider that prefers the configured one but transparently falls back to
 * the local templates if generation fails. Tools see a single reliable
 * interface and never have to think about outages or missing keys.
 */
class ResilientProvider implements LLMProvider {
  readonly name: string;
  readonly available = true;
  private fallback = new LocalProvider();

  constructor(private primary: LLMProvider) {
    this.name = primary.name;
  }

  async generate(opts: GenerateOptions): Promise<string> {
    if (!this.primary.available) return this.fallback.generate(opts);
    try {
      return await this.primary.generate(opts);
    } catch (err) {
      logger.warn(`llm provider "${this.primary.name}" failed, using local fallback`, `${err}`);
      return this.fallback.generate(opts);
    }
  }
}

export function createLLM(): LLMProvider {
  if (config.llm.provider === 'anthropic' && config.llm.apiKey) {
    logger.info('llm: anthropic provider active', { model: config.llm.model });
    return new ResilientProvider(new AnthropicProvider(config.llm.apiKey, config.llm.model));
  }
  if (config.llm.provider === 'anthropic') {
    logger.warn('llm: anthropic selected but ANTHROPIC_API_KEY missing — using local templates');
  }
  return new LocalProvider();
}
