import { spawn } from 'node:child_process';
import { config } from '../config.js';
import { logger } from '../logger.js';

/**
 * Voice is phase 2. We define the interfaces now and ship stubs so the rest of
 * the system can already "speak" and "listen" through a stable contract. Real
 * providers (Whisper, ElevenLabs, browser Web Speech, native OS) slot in behind
 * these without touching the assistant.
 */

export interface SpeechToText {
  readonly name: string;
  /** Transcribe an audio file/buffer to text. Returns Hebrew by default. */
  transcribe(audioPath: string, locale?: string): Promise<string>;
}

export interface TextToSpeech {
  readonly name: string;
  /** Speak the given text aloud (or render to audio). */
  speak(text: string, locale?: string): Promise<void>;
}

// ── Stubs ─────────────────────────────────────────────────────────────────────

class StubSTT implements SpeechToText {
  readonly name = 'stub';
  async transcribe(): Promise<string> {
    throw new Error('קלט קולי עדיין לא מחובר (שלב 2). חברו Whisper / דפדפן.');
  }
}

class StubTTS implements TextToSpeech {
  readonly name = 'stub';
  async speak(): Promise<void> {
    /* no-op: the CLI prints the text; audio comes in phase 2 */
  }
}

/**
 * Best-effort native OS speech, useful for a quick desktop demo. Tries `say`
 * (macOS) and `spd-say`/`espeak` (Linux). Never throws — degrades to silence.
 */
class NativeTTS implements TextToSpeech {
  readonly name = 'native';
  async speak(text: string): Promise<void> {
    const candidates =
      process.platform === 'darwin'
        ? [['say', [text]]]
        : [
            ['spd-say', [text]],
            ['espeak', [text]],
          ];
    for (const [cmd, args] of candidates as [string, string[]][]) {
      const ok = await tryRun(cmd, args);
      if (ok) return;
    }
    logger.debug('native TTS unavailable on this OS');
  }
}

function tryRun(cmd: string, args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const child = spawn(cmd, args, { stdio: 'ignore' });
      child.on('error', () => resolve(false));
      child.on('exit', (code) => resolve(code === 0));
    } catch {
      resolve(false);
    }
  });
}

export function createSTT(): SpeechToText {
  switch (config.voice.stt) {
    case 'stub':
    default:
      return new StubSTT();
  }
}

export function createTTS(): TextToSpeech {
  switch (config.voice.tts) {
    case 'native':
      return new NativeTTS();
    case 'stub':
    default:
      return new StubTTS();
  }
}
