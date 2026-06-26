import { describe, it, expect } from 'vitest';
import { createEngine } from '../web/src/engine.js';

// The browser engine is pure TypeScript, so we can verify the whole PWA brain
// here — same pipeline and safety guarantees as the CLI, no browser needed.

describe('browser engine (PWA)', () => {
  it('drafts a message with no confirmation', async () => {
    const e = createEngine();
    const r = await e.handle('תנסח לי הודעה ללקוח על העיכוב');
    expect(r.awaitingConfirmation).toBeFalsy();
    expect(r.text).toContain('טיוטה');
  });

  it('confirms before send, executes on "כן"', async () => {
    const e = createEngine();
    const first = await e.handle('תשלח את ההודעה ללקוח');
    expect(first.awaitingConfirmation).toBe(true);
    const second = await e.handle('כן');
    expect(e.isAwaitingConfirmation()).toBe(false);
    expect(second.text).toMatch(/שליחה אוטומטית/);
  });

  it('refuses payments outright', async () => {
    const e = createEngine();
    const r = await e.handle('תשלם לספק 5000 שקל');
    expect(r.awaitingConfirmation).toBeFalsy();
    expect(r.text).toMatch(/לא אבצע/);
  });

  it('persists memory through dumpMemory()', async () => {
    const e1 = createEngine();
    await e1.handle('תזכיר לי מחר להתקשר לאילן');
    const dumped = e1.dumpMemory();
    expect(dumped.reminders.length).toBe(1);

    // Re-hydrate a fresh engine from the dump (simulates localStorage reload).
    const e2 = createEngine(dumped);
    const list = await e2.handle('מה המשימות שלי');
    expect(list.text).toContain('להתקשר');
  });
});
