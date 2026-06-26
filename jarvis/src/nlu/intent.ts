import type { Intent, IntentResult, Locale } from '../types.js';

/**
 * Rule-based intent classifier for the MVP. Hebrew-first, English-aware.
 *
 * It's deliberately simple and transparent: a prioritised list of patterns,
 * first match wins. This keeps Jarvis fully local and predictable. A future
 * phase can swap this for an LLM classifier behind the same interface
 * (text → IntentResult) without changing any caller.
 */

interface Rule {
  intent: Intent;
  patterns: RegExp[];
}

// Order matters — more specific intents first.
const RULES: Rule[] = [
  {
    intent: 'payment',
    patterns: [/תשלם|לשלם|תעביר\s+כסף|העברת\s+כסף|תחתום|לחתום\s+על\s+חוזה/, /\bpay\b|payment|wire money|sign (the )?contract/i],
  },
  {
    intent: 'delete_file',
    patterns: [/תמחק|למחוק/, /\bdelete\b|remove file/i],
  },
  {
    intent: 'send_message',
    patterns: [/תשלח|לשלוח/, /\bsend\b/i],
  },
  {
    intent: 'official_letter',
    patterns: [/מכתב\s*רשמי|מכתב|תכין\s+לי\s+מכתב/, /official letter|formal letter|letter/i],
  },
  {
    intent: 'draft_message',
    patterns: [/תנסח|נסח|תכתוב\s+(לי\s+)?הודעה|לנסח|הודעה\s+ל/, /draft (a )?message|write (a )?message|compose/i],
  },
  {
    intent: 'reminder',
    patterns: [/תזכיר|להזכיר|תזכורת/, /remind me|reminder/i],
  },
  {
    intent: 'project_summary',
    patterns: [/תסכם|סכם\b|סיכום|תעדכן\s+אותי\s+על\s+הפרויקט/, /summari[sz]e|project summary|summary of/i],
  },
  {
    intent: 'find_file',
    patterns: [/תמצא|מצא\b|חפש\s+(לי\s+)?קובץ|איפה\s+הקובץ/, /find (a )?file|search file|where is the file/i],
  },
  {
    intent: 'list_tasks',
    patterns: [/מה\s+המשימות|רשימת\s+משימות|משימות\s+פתוחות|המשימות\s+שלי|מה\s+פתוח/, /list tasks|open tasks|my tasks|what'?s open/i],
  },
  {
    intent: 'complete_task',
    patterns: [/סיימתי|בוצע|תסמן\s+(ש)?בוצע|השלמתי/, /done with|completed|mark done/i],
  },
  {
    intent: 'add_task',
    patterns: [/תוסיף\s+(לי\s+)?משימה|משימה\s+חדשה|תוסיף\s+למשימות/, /add (a )?task|new task/i],
  },
  {
    intent: 'add_contact',
    patterns: [/תוסיף\s+(לי\s+)?איש\s+קשר|איש\s+קשר\s+חדש|תשמור\s+(לי\s+)?(את\s+)?המספר/, /add (a )?contact|save (the )?number/i],
  },
  {
    intent: 'set_preference',
    patterns: [/תזכור\s+ש|ההעדפה\s+שלי|סגנון\s+הכתיבה|תעדכן\s+העדפה/, /remember that|my preference|writing style/i],
  },
  {
    intent: 'show_memory',
    patterns: [/מה\s+אתה\s+זוכר|מה\s+יש\s+לך\s+עליי|הזיכרון\s+שלך/, /what do you remember|show memory/i],
  },
  {
    intent: 'advise',
    patterns: [/מה\s+לעשות|מה\s+הצעד|מה\s+עכשיו|תסביר\s+לי\s+מה\s+לעשות|במה\s+להתמקד/, /what should i do|what'?s next|how to proceed/i],
  },
  {
    intent: 'help',
    patterns: [/^\s*עזרה\s*$|מה\s+אתה\s+יודע\s+לעשות|מה\s+אתה\s+יכול/, /^\s*help\s*$|what can you do/i],
  },
];

function detectLocale(text: string): Locale {
  // If it contains Hebrew letters, treat it as Hebrew.
  return /[֐-׿]/.test(text) ? 'he' : 'en';
}

/** Strip leading trigger words / fillers so we can reuse the remainder as content. */
function remainderAfter(text: string, triggers: RegExp): string {
  return text.replace(triggers, ' ').replace(/\s+/g, ' ').trim();
}

const TIME_WORDS = /(מחר|היום|מחרתיים|הערב|בבוקר|בצהריים|אחר\s*הצהריים|בעוד\s+\S+|ביום\s+\S+|tomorrow|today|tonight|this evening|in \d+ \w+|next \w+)/i;

function extractEntities(intent: Intent, text: string): Record<string, string | undefined> {
  const entities: Record<string, string | undefined> = {};

  if (intent === 'reminder') {
    const time = text.match(TIME_WORDS);
    if (time) entities.when = time[0].trim();
    // The task is the text with the reminder trigger and the time stripped.
    let task = remainderAfter(text, /תזכיר\s+לי|תזכיר|להזכיר|תזכורת|remind me( to)?|reminder( to)?/gi);
    if (time) task = task.replace(time[0], ' ').replace(/\s+/g, ' ').trim();
    // Note: don't strip a leading "ל" — it's the infinitive prefix (להתקשר), not "to X".
    entities.task = task.replace(/^to\s+/i, '').trim() || undefined;
  }

  if (intent === 'draft_message' || intent === 'send_message') {
    let topic = remainderAfter(
      text,
      /תנסח\s+לי|תנסח|נסח|תכתוב\s+הודעה|הודעה|תשלח|לשלוח|draft|message|compose|send/gi,
    );
    // The recipient is the leading "ל<name>" token of the remainder ("ללקוח", "לאילן").
    const to = topic.match(/^ל([֐-׿]+)/);
    if (to && to[1]) {
      entities.recipient = to[1];
      topic = topic.slice(to[0].length).trim();
    }
    const enTo = text.match(/\bto ([A-Za-z]+)/i);
    if (enTo && enTo[1]) entities.recipient = enTo[1];
    // Strip a leading connector so the topic reads cleanly in the template.
    topic = topic
      .replace(/^(על|בנושא|בנוגע\s+ל|בקשר\s+ל|regarding|about)\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim();
    entities.topic = topic || undefined;
  }

  if (intent === 'official_letter') {
    entities.topic = remainderAfter(
      text,
      /תכין\s+לי|תכין|מכתב\s+רשמי|מכתב|official letter|formal letter|letter|prepare/gi,
    );
  }

  if (intent === 'project_summary') {
    const name = remainderAfter(
      text,
      /תסכם\s+לי|תסכם|סכם|סיכום|את\s+הפרויקט|הפרויקט\s+של|summari[sz]e|project summary|summary of|the project/gi,
    );
    entities.project = name || undefined;
  }

  if (intent === 'find_file') {
    const quoted = text.match(/["'“”]([^"'“”]+)["'“”]/);
    if (quoted && quoted[1]) entities.name = quoted[1].trim();
    else
      entities.name =
        remainderAfter(
          text,
          /תמצא\s+לי|תמצא|מצא|חפש\s+לי|חפש|קובץ|בשם|find (a )?file|search file|file (named|called)|where is the file/gi,
        ) || undefined;
  }

  if (intent === 'add_task') {
    entities.task = remainderAfter(text, /תוסיף\s+לי\s+משימה|תוסיף\s+משימה|משימה\s+חדשה|תוסיף\s+למשימות|add (a )?task|new task/gi);
    const time = text.match(TIME_WORDS);
    if (time) entities.due = time[0].trim();
  }

  if (intent === 'complete_task') {
    entities.task = remainderAfter(text, /סיימתי\s+(עם|את)?|בוצע|תסמן\s+שבוצע|השלמתי|done with|completed|mark done/gi);
  }

  if (intent === 'add_contact') {
    const name = text.match(/\b([֐-׿]{2,})\b(?!.*\b\1\b)/); // last hebrew word as a weak guess
    entities.name = name?.[1];
    const phone = text.match(/(\+?\d[\d\-\s]{6,}\d)/);
    if (phone) entities.phone = phone[1]?.replace(/\s/g, '');
  }

  if (intent === 'set_preference') {
    entities.value = remainderAfter(text, /תזכור\s+ש|ההעדפה\s+שלי\s+היא|סגנון\s+הכתיבה\s+שלי\s+הוא|תעדכן\s+העדפה|remember that|my preference is|writing style is/gi);
  }

  return entities;
}

export function classifyIntent(text: string): IntentResult {
  const trimmed = text.trim();
  const locale = detectLocale(trimmed);

  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(trimmed))) {
      return {
        intent: rule.intent,
        confidence: 0.85,
        entities: extractEntities(rule.intent, trimmed),
        rawText: trimmed,
        locale,
      };
    }
  }

  return { intent: 'unknown', confidence: 0.2, entities: {}, rawText: trimmed, locale };
}
