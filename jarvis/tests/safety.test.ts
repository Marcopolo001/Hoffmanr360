import { describe, it, expect } from 'vitest';
import { classify, evaluate } from '../src/safety/safety.js';

describe('safety layer', () => {
  it('blocks money / legal actions', () => {
    expect(classify('payment')).toBe('blocked');
    expect(classify('financial_commitment')).toBe('blocked');
    expect(classify('sign_contract')).toBe('blocked');
  });

  it('requires confirmation for outward / irreversible actions', () => {
    expect(classify('send_email')).toBe('confirm');
    expect(classify('delete_file')).toBe('confirm');
    expect(classify('send_whatsapp')).toBe('confirm');
  });

  it('treats everything else as safe', () => {
    expect(classify('draft_message')).toBe('safe');
    expect(classify('list_tasks')).toBe('safe');
  });

  it('produces a refusal message for blocked actions', () => {
    const d = evaluate({ type: 'payment', description: 'לשלם לספק', payload: {} });
    expect(d.sensitivity).toBe('blocked');
    expect(d.message.length).toBeGreaterThan(0);
  });

  it('produces a confirm prompt for confirm actions', () => {
    const d = evaluate({ type: 'delete_file', description: 'למחוק קובץ', payload: {} });
    expect(d.sensitivity).toBe('confirm');
    expect(d.message).toMatch(/לאשר/);
  });
});
