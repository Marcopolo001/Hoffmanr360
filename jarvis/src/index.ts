#!/usr/bin/env node
import readline from 'node:readline';
import { Assistant } from './assistant.js';
import { createTTS } from './voice/index.js';
import { config } from './config.js';
import { logger } from './logger.js';

const tts = createTTS();

function render(reply: { text: string; suggestion?: string }): string {
  const parts = [reply.text];
  if (reply.suggestion) parts.push(`\n↩︎ ${reply.suggestion}`);
  return parts.filter(Boolean).join('\n');
}

async function respond(assistant: Assistant, input: string): Promise<void> {
  const reply = await assistant.handle(input);
  const out = render(reply);
  // eslint-disable-next-line no-console
  console.log(`\nג'רוויס: ${out}\n`);
  // Phase-2 voice: speak the reply if a TTS provider is active (no-op for stub).
  await tts.speak(reply.text, config.locale).catch(() => undefined);
}

async function oneShot(input: string): Promise<void> {
  const assistant = new Assistant();
  await respond(assistant, input);
}

function interactive(): void {
  const assistant = new Assistant();
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  // eslint-disable-next-line no-console
  console.log(
    [
      "שלום, אני ג'רוויס — העוזר האישי שלך.",
      'כתוב פקודה בעברית (או באנגלית). "עזרה" לרשימת יכולות, "יציאה" לסיום.',
      'פעולות רגישות (שליחה, מחיקה, תשלום) תמיד יבקשו אישור.',
    ].join('\n'),
  );

  const prompt = () => {
    const hint = assistant.isAwaitingConfirmation() ? '(כן/לא) › ' : '› ';
    rl.setPrompt(hint);
    rl.prompt();
  };

  prompt();
  rl.on('line', async (line) => {
    const text = line.trim();
    if (/^(יציאה|צא|exit|quit|q)$/i.test(text)) {
      // eslint-disable-next-line no-console
      console.log('להתראות. אני כאן כשתצטרך.');
      rl.close();
      return;
    }
    try {
      await respond(assistant, text);
    } catch (err) {
      logger.error('cli turn failed', `${err}`);
    }
    prompt();
  });

  rl.on('close', () => process.exit(0));
}

const argv = process.argv.slice(2);
if (argv.length > 0) {
  void oneShot(argv.join(' '));
} else {
  interactive();
}
