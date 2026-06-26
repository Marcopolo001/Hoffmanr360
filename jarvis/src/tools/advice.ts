import type { Tool, ToolContext } from './types.js';
import type { IntentResult, ToolResult } from '../types.js';

export const adviseTool: Tool = {
  name: 'advise',
  intents: ['advise'],
  async run(_intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const tasks = ctx.memory.openTasks();
    const reminders = ctx.memory.listReminders();
    const text = await ctx.llm.generate({
      system:
        'אתה עוזר ניהולי בעברית. בהינתן משימות פתוחות, הצע במה להתמקד עכשיו — קצר, 2-3 צעדים, מעשי.',
      prompt: [
        'kind: advice',
        `open_tasks: ${tasks.map((t) => t.text).join('|') || ''}`,
        `reminders: ${reminders.map((r) => `${r.text} (${r.when})`).join('|') || ''}`,
      ].join('\n'),
      maxTokens: 500,
    });
    return {
      text,
      suggestion: tasks.length ? 'רוצה שאתחיל מהראשון?' : 'רוצה להוסיף משימה ראשונה?',
      data: { openTasks: tasks.length },
    };
  },
};

export const helpTool: Tool = {
  name: 'help',
  intents: ['help', 'unknown'],
  async run(intent: IntentResult): Promise<ToolResult> {
    const intro =
      intent.intent === 'unknown'
        ? 'לא בטוח שהבנתי. הנה מה שאני יודע לעשות:'
        : 'הנה מה שאני יודע לעשות:';
    const items = [
      '• "תנסח לי הודעה ללקוח ..." — טיוטת הודעה',
      '• "תכין לי מכתב רשמי בנושא ..." — מכתב רשמי',
      '• "תזכיר לי מחר להתקשר לאילן" — תזכורת + משימה',
      '• "תסכם לי את הפרויקט X" — סיכום פרויקט',
      '• "תמצא לי קובץ בשם ..." — חיפוש קובץ',
      '• "תסביר לי מה לעשות עכשיו" — סדר עדיפויות',
      '• "מה המשימות שלי" / "תוסיף לי משימה ..." — ניהול משימות',
      '• "תזכור שאני מעדיף סגנון קצר" — העדפות וסגנון',
    ];
    return {
      text: [intro, ...items].join('\n'),
      suggestion: 'שליחה, מחיקה ותשלומים — תמיד יבקשו ממך אישור קודם.',
    };
  },
};
