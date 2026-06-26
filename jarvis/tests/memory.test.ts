import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MemoryStore } from '../src/memory/store.js';

let file: string;

beforeEach(() => {
  file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-')), 'memory.json');
});

afterEach(() => {
  try {
    fs.rmSync(path.dirname(file), { recursive: true, force: true });
  } catch {
    /* ignore */
  }
});

describe('MemoryStore', () => {
  it('persists tasks across instances', () => {
    const a = new MemoryStore(file);
    a.addTask('להזמין בטון', 'מחר');
    expect(a.openTasks()).toHaveLength(1);

    const b = new MemoryStore(file);
    expect(b.openTasks()).toHaveLength(1);
    expect(b.openTasks()[0]!.text).toBe('להזמין בטון');
  });

  it('completes tasks by partial text', () => {
    const m = new MemoryStore(file);
    m.addTask('להתקשר לאילן');
    const done = m.completeTask('אילן');
    expect(done?.done).toBe(true);
    expect(m.openTasks()).toHaveLength(0);
  });

  it('upserts projects and appends notes', () => {
    const m = new MemoryStore(file);
    m.upsertProject('מגדל הים', { status: 'בביצוע', notes: ['יציקת קומה 3'] });
    m.upsertProject('מגדל הים', { notes: ['אישור איטום'] });
    const p = m.findProject('מגדל');
    expect(p?.status).toBe('בביצוע');
    expect(p?.notes).toHaveLength(2);
  });

  it('stores contacts and writing style', () => {
    const m = new MemoryStore(file);
    m.addContact({ name: 'אילן', phone: '050-1234567' });
    expect(m.findContact('אילן')?.phone).toBe('050-1234567');
    m.setWritingStyle('קצר וישיר');
    expect(m.getWritingStyle()).toBe('קצר וישיר');
  });
});
