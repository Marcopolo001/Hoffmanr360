import type { PendingAction, Reply } from './types.js';
import { classifyIntent } from './nlu/intent.js';
import { evaluate } from './safety/safety.js';
import { ToolRegistry } from './tools/index.js';
import { MemoryStore } from './memory/store.js';
import { createLLM, type LLMProvider } from './llm/index.js';
import { gmail, messaging, calendar, drive } from './integrations/index.js';
import { config } from './config.js';
import { logger } from './logger.js';

// Note: JS \b word boundaries don't work on Hebrew letters, so we match the
// affirmative/negative word followed by whitespace, punctuation, or end-of-input.
const AFFIRMATIVE = /^(כן|אשר|תאשר|בסדר|אוקיי|אוקי|סבבה|בטח|yes|y|ok|okay|confirm|go ahead)(?:[\s.,!]|$)/i;
const NEGATIVE = /^(לא|ביטול|בטל|עצור|תעצור|no|n|cancel|stop)(?:[\s.,!]|$)/i;

/**
 * The Jarvis brain. Every typed (later: spoken) command flows through `handle`,
 * which runs the pipeline:
 *   1. understand → 2. classify intent → 3. pick a tool → 4. run it →
 *   5. if the result is sensitive, ask for confirmation (or refuse) →
 *   6. reply in short, clear Hebrew → 7. suggest the next step.
 */
export class Assistant {
  private registry = new ToolRegistry();
  private memory: MemoryStore;
  private llm: LLMProvider;
  private pending: PendingAction | undefined;

  constructor(memory?: MemoryStore, llm?: LLMProvider) {
    this.memory = memory ?? new MemoryStore(config.memoryFile);
    this.llm = llm ?? createLLM();
  }

  async handle(input: string): Promise<Reply> {
    const text = input.trim();
    if (!text) return { text: 'לא שמעתי כלום. מה לעשות?' };

    // If we're mid-confirmation, this turn is a yes/no answer.
    if (this.pending) return this.resolveConfirmation(text);

    try {
      const intent = classifyIntent(text);
      logger.info('intent', { intent: intent.intent, confidence: intent.confidence });

      const tool = this.registry.resolve(intent.intent);
      if (!tool) {
        return { text: 'עוד לא יודע לעשות את זה. אמור "עזרה" כדי לראות מה כן.' };
      }

      const result = await tool.run(intent, { memory: this.memory, llm: this.llm });

      // Sensitive action? Route through the safety layer.
      if (result.pendingConfirmation) {
        return this.gate(result.pendingConfirmation);
      }

      return {
        text: result.text,
        suggestion: result.suggestion,
        data: result.data,
      };
    } catch (err) {
      logger.error('handle failed', `${err}`);
      return { text: 'משהו השתבש אצלי. נסה שוב, או נסח אחרת.' };
    }
  }

  /** Step 5: apply the safety policy to a sensitive action. */
  private gate(action: PendingAction): Reply {
    const decision = evaluate(action);
    if (decision.sensitivity === 'blocked') {
      logger.warn('blocked action refused', { type: action.type });
      return { text: decision.message };
    }
    if (decision.sensitivity === 'confirm') {
      this.pending = action;
      return { text: decision.message, awaitingConfirmation: true };
    }
    // 'safe' should not reach here (tools only gate sensitive actions), but be safe.
    return { text: '' };
  }

  private async resolveConfirmation(text: string): Promise<Reply> {
    const action = this.pending!;
    if (NEGATIVE.test(text)) {
      this.pending = undefined;
      return { text: 'בוטל. לא ביצעתי כלום.' };
    }
    if (!AFFIRMATIVE.test(text)) {
      return {
        text: 'לא הבנתי — לאשר את הפעולה? ענה "כן" או "לא".',
        awaitingConfirmation: true,
      };
    }
    this.pending = undefined;
    try {
      const text2 = await this.executeAction(action);
      return { text: text2 };
    } catch (err) {
      logger.error('action execution failed', `${err}`);
      return { text: 'הפעולה נכשלה. בדוק את ההגדרות ונסה שוב.' };
    }
  }

  /** Runs a confirmed sensitive action through the relevant integration. */
  private async executeAction(action: PendingAction): Promise<string> {
    switch (action.type) {
      case 'send_email': {
        const to = String(action.payload.recipient ?? '');
        const body = String(action.payload.body ?? '');
        const r = await gmail.send(to, 'הודעה מ-Jarvis', body);
        return r.message;
      }
      case 'send_message':
      case 'send_whatsapp':
      case 'send_telegram': {
        const to = String(action.payload.recipient ?? '');
        const body = String(action.payload.body ?? '');
        const r = await messaging.send('Telegram/WhatsApp', to, body);
        return r.message;
      }
      case 'schedule_event': {
        const r = await calendar.createEvent(
          String(action.payload.title ?? ''),
          String(action.payload.when ?? ''),
        );
        return r.message;
      }
      case 'delete_file': {
        const name = String(action.payload.name ?? '');
        const { matches } = await drive.findByName(name);
        if (matches.length === 0) return `לא מצאתי קובץ למחיקה שמתאים ל"${name}".`;
        if (matches.length > 1)
          return `נמצאו כמה קבצים תואמים — מחיקה אוטומטית של כמה קבצים נחסמה לבטיחות. צמצם את החיפוש.`;
        const r = await drive.deleteFile(matches[0]!);
        return r.message;
      }
      default:
        return 'לא ידעתי לבצע את הפעולה הזו.';
    }
  }

  /** Exposed for the CLI status line / tests. */
  isAwaitingConfirmation(): boolean {
    return this.pending !== undefined;
  }
}
