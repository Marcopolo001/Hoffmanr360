import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Assistant } from '../src/assistant.js';
import { MemoryStore } from '../src/memory/store.js';
import type { LLMProvider } from '../src/llm/index.js';

// Deterministic fake LLM so the pipeline tests never touch the network.
const fakeLLM: LLMProvider = {
  name: 'fake',
  available: true,
  async generate() {
    return 'טקסט לדוגמה';
  },
};

let dir: string;
let assistant: Assistant;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-'));
  const memory = new MemoryStore(path.join(dir, 'memory.json'));
  assistant = new Assistant(memory, fakeLLM);
});

afterEach(() => {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
});

describe('assistant pipeline', () => {
  it('drafts a message without asking for confirmation', async () => {
    const reply = await assistant.handle('תנסח לי הודעה ללקוח על העיכוב');
    expect(reply.awaitingConfirmation).toBeFalsy();
    expect(reply.text).toContain('טיוטה');
  });

  it('asks for confirmation before sending, then executes on "כן"', async () => {
    const first = await assistant.handle('תשלח את ההודעה ללקוח');
    expect(first.awaitingConfirmation).toBe(true);
    expect(assistant.isAwaitingConfirmation()).toBe(true);

    const second = await assistant.handle('כן');
    expect(assistant.isAwaitingConfirmation()).toBe(false);
    // Gmail is a stub → it reports "not connected" but the flow completed.
    expect(second.text).toMatch(/Gmail/);
  });

  it('cancels a sensitive action on "לא"', async () => {
    await assistant.handle('תמחק את הקובץ הישן');
    expect(assistant.isAwaitingConfirmation()).toBe(true);
    const reply = await assistant.handle('לא');
    expect(reply.text).toContain('בוטל');
    expect(assistant.isAwaitingConfirmation()).toBe(false);
  });

  it('blocks payments outright — never even asks', async () => {
    const reply = await assistant.handle('תשלם לספק 5000 שקל');
    expect(reply.awaitingConfirmation).toBeFalsy();
    expect(assistant.isAwaitingConfirmation()).toBe(false);
    expect(reply.text).toMatch(/לא אבצע/);
  });

  it('stores a reminder as both reminder and open task', async () => {
    const reply = await assistant.handle('תזכיר לי מחר להתקשר לאילן');
    expect(reply.text).toMatch(/אזכיר/);
    const list = await assistant.handle('מה המשימות שלי');
    expect(list.text).toContain('להתקשר');
  });

  it('replies with help for unknown input', async () => {
    const reply = await assistant.handle('@@@ ??? @@@');
    expect(reply.text).toMatch(/יודע לעשות/);
  });
});
