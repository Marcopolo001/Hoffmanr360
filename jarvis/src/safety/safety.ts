import type { PendingAction, Sensitivity } from '../types.js';

/**
 * The safety layer. A single, auditable place that decides how dangerous an
 * action is. Tools never act on the world directly — they hand a PendingAction
 * to the assistant, and the assistant asks this module what to do.
 *
 *  - safe    → execute immediately
 *  - confirm → ask the user first (irreversible / outward-facing)
 *  - blocked → never do automatically (money, legal/financial commitments)
 */

const BLOCKED = new Set([
  'payment',
  'financial_commitment',
  'legal_commitment',
  'sign_contract',
  'transfer_money',
]);

const CONFIRM = new Set([
  'send_email',
  'send_message',
  'send_whatsapp',
  'send_telegram',
  'delete_file',
  'overwrite_file',
  'schedule_event',
]);

export function classify(actionType: string): Sensitivity {
  if (BLOCKED.has(actionType)) return 'blocked';
  if (CONFIRM.has(actionType)) return 'confirm';
  return 'safe';
}

export interface SafetyDecision {
  sensitivity: Sensitivity;
  /** Hebrew message to show the user for this decision. */
  message: string;
}

export function evaluate(action: PendingAction): SafetyDecision {
  const sensitivity = classify(action.type);
  switch (sensitivity) {
    case 'blocked':
      return {
        sensitivity,
        message:
          `לא אבצע פעולה כזו אוטומטית. ${action.description} כרוך בהתחייבות כספית/משפטית — ` +
          'זה בידיים שלך בלבד.',
      };
    case 'confirm':
      return {
        sensitivity,
        message: `רגע לפני שאני מבצע: ${action.description}\nלאשר? (כן / לא)`,
      };
    default:
      return { sensitivity, message: '' };
  }
}
