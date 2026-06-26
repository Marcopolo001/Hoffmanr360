import type { Tool, ToolContext } from './types.js';
import type { IntentResult, ToolResult } from '../types.js';

/** Builds the structured prompt our providers (local + Anthropic) understand. */
function buildPrompt(kind: string, fields: Record<string, string | undefined>): string {
  const lines = [`kind: ${kind}`];
  for (const [k, v] of Object.entries(fields)) if (v) lines.push(`${k}: ${v}`);
  return lines.join('\n');
}

function system(ctx: ToolContext): string {
  return (
    'אתה עוזר אישי שכותב בעברית ברורה, ישירה, חמה ועסקית, לבעל עסק בתחום הבנייה וניהול הפרויקטים. ' +
    `סגנון הכתיבה המועדף: ${ctx.memory.getWritingStyle()} ` +
    'החזר רק את גוף הטקסט, בלי הסברים ובלי הקדמות.'
  );
}

export const draftMessageTool: Tool = {
  name: 'draft_message',
  intents: ['draft_message'],
  async run(intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const recipient = intent.entities.recipient;
    const contact = recipient ? ctx.memory.findContact(recipient) : undefined;
    const text = await ctx.llm.generate({
      system: system(ctx),
      prompt: buildPrompt('message', {
        recipient: contact?.name ?? recipient ?? 'לקוח',
        topic: intent.entities.topic,
        sender: ctx.memory.getPreferences().sender,
      }),
      maxTokens: 800,
    });
    return {
      text: `הנה טיוטה:\n\n${text}`,
      suggestion: 'רוצה שאערוך, או שאשלח? (שליחה דורשת אישור)',
      data: { draft: text, recipient: contact?.name ?? recipient },
    };
  },
};

export const officialLetterTool: Tool = {
  name: 'official_letter',
  intents: ['official_letter'],
  async run(intent: IntentResult, ctx: ToolContext): Promise<ToolResult> {
    const prefs = ctx.memory.getPreferences();
    const text = await ctx.llm.generate({
      system: system(ctx),
      prompt: buildPrompt('official_letter', {
        topic: intent.entities.topic,
        recipient: intent.entities.recipient,
        sender: prefs.sender,
        company: prefs.company,
      }),
      maxTokens: 1200,
    });
    return {
      text: `הנה טיוטת מכתב רשמי:\n\n${text}`,
      suggestion: 'רוצה שאתאים פרטים (נמען, תאריך, חתימה)?',
      data: { letter: text },
    };
  },
};

/**
 * Money / legal commitments. This tool never acts — it hands a 'payment' action
 * to the safety layer, which is hard-wired to refuse it. Present so the intent
 * resolves to a clear, principled "no" rather than "I don't know how".
 */
export const paymentTool: Tool = {
  name: 'payment',
  intents: ['payment'],
  async run(intent: IntentResult): Promise<ToolResult> {
    return {
      text: '',
      pendingConfirmation: {
        type: 'payment',
        description: 'לבצע תשלום או התחייבות כספית/משפטית',
        payload: { raw: intent.rawText },
      },
    };
  },
};

export const sendMessageTool: Tool = {
  name: 'send_message',
  intents: ['send_message'],
  async run(intent: IntentResult): Promise<ToolResult> {
    const recipient = intent.entities.recipient ?? 'לקוח';
    // We never send here. We hand a sensitive action to the safety layer.
    return {
      text: '',
      pendingConfirmation: {
        type: 'send_email',
        description: `לשלוח את ההודעה ל"${recipient}"`,
        payload: { recipient, body: intent.entities.topic ?? '' },
      },
    };
  },
};
