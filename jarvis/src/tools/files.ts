import type { Tool, ToolContext } from './types.js';
import type { IntentResult, ToolResult } from '../types.js';
import { drive } from '../integrations/index.js';

export const findFileTool: Tool = {
  name: 'find_file',
  intents: ['find_file'],
  async run(intent: IntentResult): Promise<ToolResult> {
    const name = intent.entities.name?.trim();
    if (!name) return { text: 'מה שם הקובץ לחפש? נסה: \'תמצא לי קובץ "חוזה"\'.' };

    const { matches, searched } = await drive.findByName(name);
    if (!searched) {
      return {
        text:
          `כדי לחפש קבצים, הגדר נתיב לתיקיות הפרויקטים (PROJECTS_ROOT) בקובץ .env. ` +
          `ברגע שתגדיר — אחפש מיד אחר "${name}".`,
      };
    }
    if (matches.length === 0) {
      return { text: `לא מצאתי קובץ שמכיל "${name}".`, suggestion: 'לנסות שם אחר?' };
    }
    const list = matches.map((p, i) => `${i + 1}. ${p}`).join('\n');
    return {
      text: `מצאתי ${matches.length} קבצים עבור "${name}":\n${list}`,
      data: { matches },
    };
  },
};

export const deleteFileTool: Tool = {
  name: 'delete_file',
  intents: ['delete_file'],
  async run(intent: IntentResult): Promise<ToolResult> {
    const name = intent.entities.name?.trim() ?? intent.rawText;
    // Deletion is irreversible → hand to the safety layer for confirmation.
    return {
      text: '',
      pendingConfirmation: {
        type: 'delete_file',
        description: `למחוק קובץ שמתאים ל"${name}"`,
        payload: { name },
      },
    };
  },
};
