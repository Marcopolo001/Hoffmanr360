import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof LEVELS;

/**
 * Tiny dependency-free logger. Writes structured lines to data/jarvis.log and
 * mirrors warn/error to the console. Never throws — logging must not crash Jarvis.
 */
export class Logger {
  private threshold: number;

  constructor(private file: string, level: Level) {
    this.threshold = LEVELS[level];
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
    } catch {
      /* ignore — we degrade to console-only */
    }
  }

  private write(level: Level, msg: string, meta?: unknown): void {
    if (LEVELS[level] < this.threshold) return;
    const line =
      JSON.stringify({
        ts: new Date().toISOString(),
        level,
        msg,
        ...(meta !== undefined ? { meta } : {}),
      }) + '\n';
    try {
      fs.appendFileSync(this.file, line);
    } catch {
      /* disk problems shouldn't take Jarvis down */
    }
    if (level === 'warn' || level === 'error') {
      // eslint-disable-next-line no-console
      console.error(`[${level}] ${msg}`);
    }
  }

  debug(msg: string, meta?: unknown): void {
    this.write('debug', msg, meta);
  }
  info(msg: string, meta?: unknown): void {
    this.write('info', msg, meta);
  }
  warn(msg: string, meta?: unknown): void {
    this.write('warn', msg, meta);
  }
  error(msg: string, meta?: unknown): void {
    this.write('error', msg, meta);
  }
}

export const logger = new Logger(config.logFile, config.logLevel);
