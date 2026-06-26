import type { Tool, ToolContext } from './types.js';
import type { IntentResult, ToolResult } from '../types.js';

export const projectSummaryTool: Tool = {
  name: 'project_summary',
  intents: ['project_summary'],
  async run(intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const name = intent.entities.project?.trim();
    const project = name ? ctx.memory.findProject(name) : ctx.memory.listProjects()[0];
    if (!project) {
      return {
        text: name
          ? `אין לי עדיין מידע שמור על "${name}". ספר לי על הפרויקט ואשמור.`
          : 'אין פרויקטים שמורים עדיין. אמור לי שם פרויקט והערות ואתחיל לעקוב.',
      };
    }
    const text = await ctx.llm.generate({
      system:
        'אתה עוזר אישי שמסכם פרויקטים בבנייה בעברית, קצר וענייני, בנקודות. החזר רק את הסיכום.',
      prompt: [
        'kind: project_summary',
        `project: ${project.name}`,
        project.status ? `status: ${project.status}` : '',
        project.client ? `client: ${project.client}` : '',
        `notes: ${project.notes.join('|')}`,
      ]
        .filter(Boolean)
        .join('\n'),
      maxTokens: 700,
    });
    return {
      text,
      suggestion: 'רוצה להוסיף הערה לפרויקט או לעדכן סטטוס?',
      data: { project },
    };
  },
};

export const addContactTool: Tool = {
  name: 'add_contact',
  intents: ['add_contact'],
  async run(intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const name = intent.entities.name?.trim();
    if (!name) return { text: 'מה שם איש הקשר? אפשר גם להוסיף מספר טלפון.' };
    ctx.memory.addContact({ name, phone: intent.entities.phone });
    return {
      text: `שמרתי את ${name}${intent.entities.phone ? ` (${intent.entities.phone})` : ''}.`,
      suggestion: 'בפעם הבאה שתבקש לכתוב לו, אשתמש בפרטים האלה.',
    };
  },
};

export const setPreferenceTool: Tool = {
  name: 'set_preference',
  intents: ['set_preference'],
  async run(intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const value = intent.entities.value?.trim();
    if (!value) return { text: 'מה לזכור? למשל: "תזכור שאני מעדיף סגנון קצר וישיר".' };
    // If it looks like a writing-style instruction, store it as such.
    if (/סגנון|כתיב|טון|נימה|style|tone/i.test(intent.rawText)) {
      ctx.memory.setWritingStyle(value);
      return { text: `עודכן סגנון הכתיבה: ${value}.` };
    }
    ctx.memory.setPreference('note', value);
    return { text: `שמרתי: ${value}.` };
  },
};

export const showMemoryTool: Tool = {
  name: 'show_memory',
  intents: ['show_memory'],
  async run(_intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const m = ctx.memory.snapshot();
    const lines = [
      `סגנון כתיבה: ${m.writingStyle}`,
      `אנשי קשר: ${m.contacts.length}`,
      `פרויקטים: ${m.projects.length}`,
      `משימות פתוחות: ${m.tasks.filter((t) => !t.done).length}`,
      `תזכורות: ${m.reminders.length}`,
    ];
    return { text: ['מה ששמור אצלי:', ...lines].join('\n'), data: m };
  },
};
