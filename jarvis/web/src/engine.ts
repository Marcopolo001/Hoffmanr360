import { classifyIntent } from '../../src/nlu/intent.js';
import { evaluate } from '../../src/safety/safety.js';
import { LocalProvider } from '../../src/llm/localProvider.js';
import {
  draftMessageTool,
  officialLetterTool,
  sendMessageTool,
  paymentTool,
} from '../../src/tools/communication.js';
import { reminderTool, addTaskTool, listTasksTool, completeTaskTool } from '../../src/tools/tasks.js';
import {
  projectSummaryTool,
  addContactTool,
  setPreferenceTool,
  showMemoryTool,
} from '../../src/tools/knowledge.js';
import { adviseTool, helpTool } from '../../src/tools/advice.js';
import type { Tool } from '../../src/tools/types.js';
import type { Intent, IntentResult, MemoryData, PendingAction, ToolResult } from '../../src/types.js';
import { BrowserMemory } from './memory.js';

// Same affirmative/negative matching as the CLI (Hebrew \b doesn't work).
const AFFIRMATIVE = /^(כן|אשר|תאשר|בסדר|אוקיי|אוקי|סבבה|בטח|yes|y|ok|okay|confirm|go ahead)(?:[\s.,!]|$)/i;
const NEGATIVE = /^(לא|ביטול|בטל|עצור|תעצור|no|n|cancel|stop)(?:[\s.,!]|$)/i;

// Browser variants of the file tools (no filesystem on a phone).
const findFileBrowserTool: Tool = {
  name: 'find_file',
  intents: ['find_file'],
  async run(): Promise<ToolResult> {
    return {
      text:
        'חיפוש קבצים יתחבר כשנחבר את Drive או את תיקיות הפרויקטים (שלב 2). ' +
        'בינתיים אני כאן לניסוח הודעות ומכתבים, סיכומים, משימות ותזכורות.',
    };
  },
};

const deleteFileBrowserTool: Tool = {
  name: 'delete_file',
  intents: ['delete_file'],
  async run(intent: IntentResult): Promise<ToolResult> {
    return {
      text: '',
      pendingConfirmation: {
        type: 'delete_file',
        description: `למחוק קובץ שמתאים ל"${intent.entities.name ?? intent.rawText}"`,
        payload: {},
      },
    };
  },
};

const TOOLS: Tool[] = [
  draftMessageTool,
  officialLetterTool,
  sendMessageTool,
  paymentTool,
  reminderTool,
  addTaskTool,
  listTasksTool,
  completeTaskTool,
  projectSummaryTool,
  addContactTool,
  setPreferenceTool,
  showMemoryTool,
  findFileBrowserTool,
  deleteFileBrowserTool,
  adviseTool,
  helpTool,
];

export interface EngineReply {
  text: string;
  suggestion?: string;
  awaitingConfirmation?: boolean;
}

/**
 * The browser brain. Identical pipeline to the CLI assistant — understand →
 * classify → tool → safety gate → reply → suggest — but fully client-side and
 * stateless about the filesystem. Memory lives in localStorage via dumpMemory().
 */
export class Engine {
  private byIntent = new Map<Intent, Tool>();
  private memory: BrowserMemory;
  private llm = new LocalProvider();
  private pending: PendingAction | undefined;

  constructor(initial?: MemoryData) {
    this.memory = new BrowserMemory(initial);
    for (const tool of TOOLS) {
      for (const intent of tool.intents) {
        if (!this.byIntent.has(intent)) this.byIntent.set(intent, tool);
      }
    }
  }

  isAwaitingConfirmation(): boolean {
    return this.pending !== undefined;
  }

  dumpMemory(): MemoryData {
    return this.memory.dump();
  }

  async handle(input: string): Promise<EngineReply> {
    const text = input.trim();
    if (!text) return { text: 'לא שמעתי כלום. מה לעשות?' };

    if (this.pending) return this.resolveConfirmation(text);

    try {
      const intent = classifyIntent(text);
      const tool = this.byIntent.get(intent.intent);
      if (!tool) return { text: 'עוד לא יודע לעשות את זה. אמור "עזרה" כדי לראות מה כן.' };

      const result = await tool.run(intent, { memory: this.memory, llm: this.llm });
      if (result.pendingConfirmation) return this.gate(result.pendingConfirmation);
      return { text: result.text, suggestion: result.suggestion };
    } catch {
      return { text: 'משהו השתבש אצלי. נסה שוב, או נסח אחרת.' };
    }
  }

  private gate(action: PendingAction): EngineReply {
    const decision = evaluate(action);
    if (decision.sensitivity === 'blocked') return { text: decision.message };
    if (decision.sensitivity === 'confirm') {
      this.pending = action;
      return { text: decision.message, awaitingConfirmation: true };
    }
    return { text: '' };
  }

  private async resolveConfirmation(text: string): Promise<EngineReply> {
    const action = this.pending!;
    if (NEGATIVE.test(text)) {
      this.pending = undefined;
      return { text: 'בוטל. לא ביצעתי כלום.' };
    }
    if (!AFFIRMATIVE.test(text)) {
      return { text: 'לא הבנתי — לאשר את הפעולה? ענה "כן" או "לא".', awaitingConfirmation: true };
    }
    this.pending = undefined;
    return { text: this.executeAction(action) };
  }

  private executeAction(action: PendingAction): string {
    switch (action.type) {
      case 'send_email':
      case 'send_message':
      case 'send_whatsapp':
      case 'send_telegram':
        return 'שליחה אוטומטית תתחבר בשלב 2 (Gmail / טלגרם). ההודעה מוכנה — אפשר להעתיק ולשלוח עכשיו.';
      case 'delete_file':
        return 'מחיקת קבצים תהיה זמינה כשנחבר את Drive (שלב 2). לא נמחק כלום.';
      default:
        return 'לא ידעתי לבצע את הפעולה הזו.';
    }
  }
}

export function createEngine(initial?: MemoryData): Engine {
  return new Engine(initial);
}
