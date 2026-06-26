import type { Tool, ToolContext } from './types.js';
import type { IntentResult, ToolResult } from '../types.js';

export const reminderTool: Tool = {
  name: 'reminder',
  intents: ['reminder'],
  async run(intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const task = intent.entities.task?.trim();
    const when = intent.entities.when?.trim() ?? 'מועד לא צויין';
    if (!task) {
      return { text: 'על מה להזכיר לך? נסה: "תזכיר לי מחר להתקשר לאילן".' };
    }
    const reminder = ctx.memory.addReminder(task, when);
    // A reminder is also a useful open task to track.
    ctx.memory.addTask(task, when);
    return {
      text: `סגור. אזכיר לך ${when}: ${task}.`,
      suggestion: 'רוצה שאוסיף את זה גם ליומן? (יחובר בשלב 2)',
      data: { reminder },
    };
  },
};

export const addTaskTool: Tool = {
  name: 'add_task',
  intents: ['add_task'],
  async run(intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const text = intent.entities.task?.trim();
    if (!text) return { text: 'מה המשימה? נסה: "תוסיף לי משימה להזמין חומר".' };
    const task = ctx.memory.addTask(text, intent.entities.due);
    return {
      text: `נוספה משימה: ${task.text}${task.due ? ` (${task.due})` : ''}.`,
      suggestion: 'רוצה לראות את כל המשימות הפתוחות?',
      data: { task },
    };
  },
};

export const listTasksTool: Tool = {
  name: 'list_tasks',
  intents: ['list_tasks'],
  async run(_intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const tasks = ctx.memory.openTasks();
    if (tasks.length === 0) {
      return { text: 'אין משימות פתוחות. רוצה להוסיף אחת?' };
    }
    const list = tasks.map((t, i) => `${i + 1}. ${t.text}${t.due ? ` — ${t.due}` : ''}`).join('\n');
    return {
      text: `המשימות הפתוחות שלך:\n${list}`,
      suggestion: 'כשתסיים אחת, אמור לי "סיימתי ..." ואסמן אותה.',
      data: { tasks },
    };
  },
};

export const completeTaskTool: Tool = {
  name: 'complete_task',
  intents: ['complete_task'],
  async run(intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const needle = intent.entities.task?.trim();
    if (!needle) return { text: 'איזו משימה לסמן כבוצעה?' };
    const task = ctx.memory.completeTask(needle);
    if (!task) return { text: `לא מצאתי משימה פתוחה שמתאימה ל"${needle}".` };
    return {
      text: `מצוין, סימנתי כבוצע: ${task.text}.`,
      suggestion: 'רוצה לראות מה נשאר?',
      data: { task },
    };
  },
};
