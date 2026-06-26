import { describe, it, expect } from 'vitest';
import { classifyIntent } from '../src/nlu/intent.js';

describe('intent classification (Hebrew examples)', () => {
  const cases: Array<[string, string]> = [
    ['תנסח לי הודעה ללקוח', 'draft_message'],
    ['תזכיר לי מחר להתקשר לאילן', 'reminder'],
    ['תסכם לי את הפרויקט', 'project_summary'],
    ['תכין לי מכתב רשמי', 'official_letter'],
    ['תמצא לי קובץ לפי שם', 'find_file'],
    ['תסביר לי מה לעשות עכשיו', 'advise'],
    ['מה המשימות שלי', 'list_tasks'],
    ['תוסיף לי משימה להזמין בטון', 'add_task'],
    ['תשלח את ההודעה ללקוח', 'send_message'],
    ['תמחק את הקובץ הישן', 'delete_file'],
    ['תשלם לספק', 'payment'],
    ['עזרה', 'help'],
  ];

  for (const [text, expected] of cases) {
    it(`"${text}" → ${expected}`, () => {
      expect(classifyIntent(text).intent).toBe(expected);
    });
  }

  it('extracts time and task from a reminder', () => {
    const r = classifyIntent('תזכיר לי מחר להתקשר לאילן');
    expect(r.entities.when).toContain('מחר');
    expect(r.entities.task).toContain('להתקשר');
  });

  it('detects English commands too', () => {
    expect(classifyIntent('remind me tomorrow to call Ilan').intent).toBe('reminder');
    expect(classifyIntent('find a file named contract').intent).toBe('find_file');
  });

  it('falls back to unknown for gibberish', () => {
    expect(classifyIntent('asdf qwerty 123').intent).toBe('unknown');
  });
});
