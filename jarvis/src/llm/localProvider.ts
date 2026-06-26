import type { GenerateOptions, LLMProvider } from './provider.js';

/**
 * Deterministic, offline provider. Produces clean, usable Hebrew drafts from
 * templates — no API key, no network. This is what makes Jarvis truly
 * local-first: every feature works out of the box, and the Anthropic provider
 * is a quality upgrade rather than a requirement.
 *
 * It reads light hints out of the structured prompt (key: value lines that the
 * tools pass in) so the templates can be filled sensibly.
 */
export class LocalProvider implements LLMProvider {
  readonly name = 'local';
  readonly available = true;

  async generate({ prompt }: GenerateOptions): Promise<string> {
    const fields = parseFields(prompt);
    const kind = fields.kind ?? 'message';

    switch (kind) {
      case 'official_letter':
        return officialLetter(fields);
      case 'project_summary':
        return projectSummary(fields);
      case 'advice':
        return advice(fields);
      case 'message':
      default:
        return clientMessage(fields);
    }
  }
}

function parseFields(prompt: string): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const line of prompt.split('\n')) {
    const m = line.match(/^([a-zA-Z_]+):\s*(.*)$/);
    if (m && m[1]) fields[m[1]] = (m[2] ?? '').trim();
  }
  return fields;
}

function clientMessage(f: Record<string, string>): string {
  const to = f.recipient ? f.recipient : 'לקוח';
  const topic = f.topic || 'העדכון האחרון';
  return [
    `שלום ${to},`,
    '',
    `רציתי לעדכן בנוגע ל${topic}.`,
    'נשמח לתאם שיחה קצרה כדי לסגור את הפרטים ולהתקדם.',
    'זמין/ה לכל שאלה.',
    '',
    'בברכה,',
    f.sender || 'רונן',
  ].join('\n');
}

function officialLetter(f: Record<string, string>): string {
  const date = new Date().toLocaleDateString('he-IL');
  const topic = f.topic || 'הנדון';
  return [
    `תאריך: ${date}`,
    'לכבוד,',
    f.recipient || '______________',
    '',
    `הנדון: ${topic}`,
    '',
    'אנו מתכבדים לפנות אליכם בנושא שבנדון.',
    'נבקש את התייחסותכם בהקדם האפשרי על מנת להמשיך בהתאם ללוחות הזמנים שנקבעו.',
    'לכל הבהרה נוספת אנו עומדים לרשותכם.',
    '',
    'בכבוד רב,',
    f.sender || 'רונן הופמן',
    f.company || 'הופמן 360 — ניהול פרויקטים ובנייה',
  ].join('\n');
}

function projectSummary(f: Record<string, string>): string {
  const name = f.project || 'הפרויקט';
  const status = f.status ? `סטטוס: ${f.status}` : 'סטטוס: לא עודכן';
  const notes = f.notes
    ? f.notes
        .split('|')
        .filter(Boolean)
        .map((n) => `• ${n.trim()}`)
        .join('\n')
    : '• אין הערות שמורות עדיין.';
  return [`סיכום — ${name}`, status, '', 'נקודות עיקריות:', notes].join('\n');
}

function advice(f: Record<string, string>): string {
  const tasks = f.open_tasks
    ? f.open_tasks
        .split('|')
        .filter(Boolean)
        .slice(0, 3)
        .map((t, i) => `${i + 1}. ${t.trim()}`)
        .join('\n')
    : '1. אין משימות פתוחות שמורות — אפשר להוסיף משימה כדי שאדע על מה להתמקד.';
  return ['הצעד הבא — לפי מה ששמור אצלי:', tasks, '', 'רוצה שאתחיל מהראשון?'].join('\n');
}
