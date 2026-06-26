import { createEngine } from './jarvis.bundle.js';

const MEM_KEY = 'jarvis.memory.v1';
const VOICE_KEY = 'jarvis.voice.v1';

// ── Load persisted memory and boot the engine ────────────────────────────────
function loadMemory() {
  try {
    const raw = localStorage.getItem(MEM_KEY);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}
function saveMemory(data) {
  try {
    localStorage.setItem(MEM_KEY, JSON.stringify(data));
  } catch {
    /* storage full / disabled — Jarvis still works for the session */
  }
}

const engine = createEngine(loadMemory());

const chat = document.getElementById('chat');
const form = document.getElementById('composer');
const input = document.getElementById('input');
const micBtn = document.getElementById('micBtn');
const voiceToggle = document.getElementById('voiceToggle');
const clearBtn = document.getElementById('clearBtn');

let voiceOn = localStorage.getItem(VOICE_KEY) !== 'off';
voiceToggle.setAttribute('aria-pressed', String(voiceOn));

// ── Rendering ────────────────────────────────────────────────────────────────
function addMessage(text, who, opts = {}) {
  const el = document.createElement('div');
  el.className = `msg ${who}${opts.confirm ? ' confirm' : ''}`;
  el.textContent = text;
  if (opts.suggestion) {
    const s = document.createElement('span');
    s.className = 'suggestion';
    s.textContent = '↩︎ ' + opts.suggestion;
    el.appendChild(s);
  }
  chat.appendChild(el);
  chat.scrollTop = chat.scrollHeight;
  return el;
}

const QUICK = [
  'תנסח לי הודעה ללקוח על עיכוב',
  'תזכיר לי מחר להתקשר לאילן',
  'תכין לי מכתב רשמי',
  'מה המשימות שלי',
  'תסביר לי מה לעשות עכשיו',
  'עזרה',
];

function addQuickChips() {
  const wrap = document.createElement('div');
  wrap.className = 'quick';
  for (const q of QUICK) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = q;
    b.addEventListener('click', () => {
      input.value = q;
      form.requestSubmit();
    });
    wrap.appendChild(b);
  }
  chat.appendChild(wrap);
  chat.scrollTop = chat.scrollHeight;
}

// ── Speech synthesis (works reliably on iOS Safari) ──────────────────────────
function speak(text) {
  if (!voiceOn || !('speechSynthesis' in window) || !text) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'he-IL';
    const heVoice = speechSynthesis.getVoices().find((v) => v.lang && v.lang.startsWith('he'));
    if (heVoice) u.voice = heVoice;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

// ── Turn handling ────────────────────────────────────────────────────────────
async function send(text) {
  const trimmed = text.trim();
  if (!trimmed) return;
  addMessage(trimmed, 'user');
  input.value = '';

  const reply = await engine.handle(trimmed);
  addMessage(reply.text, 'bot', {
    suggestion: reply.suggestion,
    confirm: reply.awaitingConfirmation,
  });
  speak(reply.text);
  saveMemory(engine.dumpMemory());
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  void send(input.value);
});

clearBtn.addEventListener('click', () => {
  chat.innerHTML = '';
  greet();
});

voiceToggle.addEventListener('click', () => {
  voiceOn = !voiceOn;
  voiceToggle.setAttribute('aria-pressed', String(voiceOn));
  localStorage.setItem(VOICE_KEY, voiceOn ? 'on' : 'off');
  if (!voiceOn && 'speechSynthesis' in window) speechSynthesis.cancel();
});

// ── Speech recognition (voice input) — best-effort; not on every iOS build ───
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SR) {
  const rec = new SR();
  rec.lang = 'he-IL';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  let recording = false;

  micBtn.addEventListener('click', () => {
    if (recording) {
      rec.stop();
      return;
    }
    try {
      rec.start();
      recording = true;
      micBtn.classList.add('recording');
    } catch {
      /* already started */
    }
  });
  rec.addEventListener('result', (e) => {
    const t = e.results[0][0].transcript;
    input.value = t;
    void send(t);
  });
  const stop = () => {
    recording = false;
    micBtn.classList.remove('recording');
  };
  rec.addEventListener('end', stop);
  rec.addEventListener('error', stop);
} else {
  micBtn.classList.add('hidden'); // device/browser without speech input
}

// ── Greeting ─────────────────────────────────────────────────────────────────
function greet() {
  addMessage(
    "שלום, אני ג'רוויס — העוזר האישי שלך.\n" +
      'כתוב פקודה בעברית (או דבר אליי). פעולות רגישות — שליחה, מחיקה, תשלום — תמיד יבקשו אישור.',
    'bot',
  );
  addQuickChips();
}
greet();

// ── PWA service worker ───────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {
      /* offline caching just won't be available */
    });
  });
}
