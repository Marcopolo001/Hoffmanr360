import 'dotenv/config';
import path from 'node:path';
import type { Locale } from './types.js';

/** Central, typed configuration sourced from environment variables. */
export interface Config {
  locale: Locale;
  dataDir: string;
  memoryFile: string;
  logFile: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  llm: {
    provider: 'local' | 'anthropic';
    model: string;
    apiKey?: string;
  };
  voice: {
    stt: string;
    tts: string;
  };
  integrations: {
    projectsRoot?: string;
    telegramToken?: string;
    googleCalendarId?: string;
  };
}

function pick<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

const dataDir = path.resolve(process.env.JARVIS_DATA_DIR ?? './data');

export const config: Config = {
  locale: pick(process.env.JARVIS_LOCALE, ['he', 'en'] as const, 'he'),
  dataDir,
  memoryFile: path.join(dataDir, 'memory.json'),
  logFile: path.join(dataDir, 'jarvis.log'),
  logLevel: pick(process.env.JARVIS_LOG_LEVEL, ['debug', 'info', 'warn', 'error'] as const, 'info'),
  llm: {
    provider: pick(process.env.JARVIS_LLM_PROVIDER, ['local', 'anthropic'] as const, 'local'),
    model: process.env.JARVIS_LLM_MODEL ?? 'claude-opus-4-8',
    apiKey: process.env.ANTHROPIC_API_KEY || undefined,
  },
  voice: {
    stt: process.env.JARVIS_STT_PROVIDER ?? 'stub',
    tts: process.env.JARVIS_TTS_PROVIDER ?? 'stub',
  },
  integrations: {
    projectsRoot: process.env.PROJECTS_ROOT || undefined,
    telegramToken: process.env.TELEGRAM_BOT_TOKEN || undefined,
    googleCalendarId: process.env.GOOGLE_CALENDAR_ID || undefined,
  },
};
