import type { Intent, IntentResult, ToolResult } from '../types.js';
import type { MemoryStore } from '../memory/store.js';
import type { LLMProvider } from '../llm/index.js';

export interface ToolContext {
  memory: MemoryStore;
  llm: LLMProvider;
}

/** A capability Jarvis can perform. One tool may serve several intents. */
export interface Tool {
  name: string;
  intents: Intent[];
  run(intent: IntentResult, ctx: ToolContext): Promise<ToolResult>;
}
