# Jarvis — עוזר אישי חכם (Hebrew-first personal AI assistant)

Jarvis is a **local-first** personal AI assistant for a construction / project-management
business owner. You give commands in natural language — **Hebrew by default**, English too —
and it replies in short, clear Hebrew. It behaves like a practical executive assistant:
understands the command, classifies intent, decides whether it needs a tool, executes safe
actions, and **always asks before anything irreversible** (sending, deleting, paying).

> Status: **Phase 1 MVP — typed commands, working today.** Voice and external
> integrations are scaffolded behind stable interfaces and land in Phase 2.

> 📱 **Want it on your iPhone?** There's a ready-to-install web app (PWA) that runs
> the whole Jarvis engine in the browser — no server, no keys, Hebrew voice output,
> works offline. See **[`web/README.md`](web/README.md)** for the 2-step setup
> (deploy to Vercel → Add to Home Screen). Quick local preview: `npm run web:serve`.

---

## 1. Architecture

Every command flows through one pipeline (`src/assistant.ts`):

```
 text in
    │
    ▼
┌─────────────┐   ┌──────────────┐   ┌──────────────┐   ┌───────────────┐
│  NLU /      │──▶│  Tool        │──▶│  Safety      │──▶│  Reply         │
│  intent     │   │  registry    │   │  layer       │   │  (Hebrew +     │
│ (rule-based)│   │ (intent→tool)│   │ safe/confirm/│   │  next step)    │
└─────────────┘   └──────┬───────┘   │  blocked     │   └───────────────┘
                         │           └──────┬───────┘
                         ▼                  ▼
                  ┌─────────────┐    ┌──────────────┐
                  │  Memory     │    │ Integrations │
                  │ (JSON DB)   │    │  (stubs)     │
                  └─────────────┘    └──────────────┘
                         │
                  ┌─────────────┐
                  │ LLM provider│  local templates (default) │ Anthropic (optional)
                  └─────────────┘
```

**The 7-step behavior** (exactly as specified):

1. **Understand** the command (`src/nlu/intent.ts`).
2. **Classify** the intent (Hebrew + English keyword rules, first match wins).
3. **Decide** whether a tool is needed (`ToolRegistry` maps intent → tool).
4. If the action is **safe**, execute immediately.
5. If the action is **sensitive**, ask for confirmation — or refuse outright.
6. **Reply** in short, clear Hebrew.
7. When relevant, **suggest the next step**.

**Why Node.js + TypeScript** (vs. Python): the existing Hoffman 360 app is already
Node.js, every planned integration (Gmail, Calendar, Drive, Telegram, WhatsApp) is
first-class in Node, browser-based Hebrew voice (Web Speech API) drops straight into the
existing PWA, and TypeScript gives type safety across the intent→tool→safety pipeline.

**Design principles**

- **Local-first.** Runs with zero API keys. The default LLM provider is offline templates;
  the Anthropic provider is a quality upgrade, not a requirement.
- **Modular.** Each capability is a self-contained `Tool`. Each external service is an
  integration stub behind an interface. Swap any piece without touching the rest.
- **Safety is a single, auditable layer** (`src/safety/safety.ts`) — not scattered `if`s.

---

## 2. File structure

```
jarvis/
├── README.md
├── package.json
├── tsconfig.json
├── .env.example              # copy to .env — everything is optional
├── data/                     # local "database" + logs (git-ignored)
├── src/
│   ├── index.ts              # CLI entry: interactive REPL + one-shot mode
│   ├── assistant.ts          # the orchestrator (the 7-step pipeline)
│   ├── config.ts             # typed env configuration
│   ├── logger.ts             # file + console logging, never throws
│   ├── types.ts              # shared types (intents, safety, memory, replies)
│   ├── nlu/
│   │   └── intent.ts         # rule-based intent classifier + slot extraction
│   ├── safety/
│   │   └── safety.ts         # safe / confirm / blocked policy
│   ├── memory/
│   │   └── store.ts          # JSON-backed memory (preferences, contacts, …)
│   ├── llm/
│   │   ├── provider.ts       # LLMProvider interface
│   │   ├── localProvider.ts  # offline templates (default)
│   │   ├── anthropicProvider.ts  # optional Claude provider (lazy-loaded)
│   │   └── index.ts          # factory + resilient fallback
│   ├── voice/
│   │   └── index.ts          # STT/TTS interfaces + stubs (+ native OS TTS)
│   ├── integrations/
│   │   └── index.ts          # Gmail / Calendar / Drive / messaging stubs
│   └── tools/
│       ├── types.ts          # Tool + ToolContext contracts
│       ├── index.ts          # tool registry
│       ├── communication.ts  # draft message, official letter, send, payment
│       ├── tasks.ts          # reminder, add/list/complete task
│       ├── knowledge.ts      # project summary, contacts, preferences, memory
│       ├── files.ts          # find file, delete file
│       └── advice.ts         # "what to do now", help
└── tests/
    ├── intent.test.ts        # intent classification + entity extraction
    ├── safety.test.ts        # the safety policy
    ├── memory.test.ts        # persistence + CRUD
    └── assistant.test.ts     # the full pipeline incl. confirmation flow
```

---

## 3. Setup & running

Requires **Node.js ≥ 18.17**.

```bash
cd jarvis
npm install

# optional: configure (Jarvis works with NO config at all)
cp .env.example .env

# interactive chat (Hebrew prompt)
npm start
#   › תנסח לי הודעה ללקוח על העיכוב
#   › יציאה        ← to quit

# one-shot (great for scripting / testing)
npm start -- 'תזכיר לי מחר להתקשר לאילן'

# tests / typecheck / build
npm test
npm run typecheck
npm run build && npm run serve   # compiled JS
```

### Optional: enable Claude for higher-quality drafts

```bash
# in .env
JARVIS_LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
JARVIS_LLM_MODEL=claude-opus-4-8
```

If the key is missing or the API is unreachable, Jarvis **automatically falls back** to the
local templates — it never breaks.

### Optional: local file search for project folders

```bash
# in .env — point at your construction project folders
PROJECTS_ROOT=/Users/ronen/Projects
```

Then `תמצא לי קובץ בשם "חוזה"` searches that tree (read-only).

---

## 4. Example commands

| You say (Hebrew)                          | Jarvis does                                            |
| ----------------------------------------- | ------------------------------------------------------ |
| `תנסח לי הודעה ללקוח על העיכוב`            | Drafts a client message, offers to edit/send           |
| `תכין לי מכתב רשמי בנושא הארכת לו"ז`        | Drafts a formal letter with date / addressee / signature |
| `תזכיר לי מחר להתקשר לאילן`                 | Saves a reminder **and** an open task                  |
| `תסכם לי את הפרויקט מגדל הים`               | Summarizes a stored project in bullet points           |
| `תמצא לי קובץ בשם "היתר בנייה"`            | Searches `PROJECTS_ROOT` for matching files            |
| `תסביר לי מה לעשות עכשיו`                   | Prioritizes your open tasks, suggests the first step   |
| `מה המשימות שלי` / `תוסיף לי משימה ...`     | Lists / adds open tasks                                 |
| `תזכור שאני מעדיף סגנון קצר וישיר`          | Updates your writing style (used in future drafts)     |
| `תשלח את ההודעה ללקוח`                      | **Asks for confirmation** before sending               |
| `תמחק את הקובץ הישן`                        | **Asks for confirmation** before deleting              |
| `תשלם לספק 5000 ₪`                          | **Refuses** — money/legal commitments are never automatic |

English works too: `remind me tomorrow to call Ilan`, `find a file named contract`.

---

## 5. Safety / permissions design

A single policy module (`src/safety/safety.ts`) classifies every world-changing action:

| Level       | Behavior                                  | Examples                                              |
| ----------- | ----------------------------------------- | ----------------------------------------------------- |
| **safe**    | Execute immediately                       | drafting, summarizing, listing tasks, file search     |
| **confirm** | Ask the user first (irreversible/outward) | `send_email`, `send_message`, `delete_file`, `schedule_event` |
| **blocked** | Never do automatically — refuse           | `payment`, `financial_commitment`, `sign_contract`    |

How it's enforced:

- Tools **never touch the outside world directly**. A sensitive tool returns a
  `PendingAction` describing what it *would* do.
- The orchestrator passes it through the safety layer. `confirm` → Jarvis asks
  "`לאשר? (כן/לא)`" and only runs it on an explicit **כן/yes**. `blocked` → Jarvis refuses
  and never even asks.
- The actual side effect runs **only after** confirmation, through an integration
  (`executeAction`). Multi-file deletes are additionally blocked as a guardrail.

This satisfies every safety requirement: no emails sent, no files deleted, and no payments
or legal/financial commitments without explicit, in-the-moment approval.

---

## 6. Memory

Simple, durable JSON at `data/memory.json` (`src/memory/store.ts`). Swappable for SQLite
later behind the same API. It holds:

- **preferences** & **writing style** (e.g. "קצר וישיר")
- **recurring contacts** (name / phone / email / role)
- **project notes** (status + bullet notes per project)
- **open tasks** and **reminders**

---

## 7. Roadmap — Phase 2 (voice & integrations)

The seams already exist as interfaces, so Phase 2 is "fill in the providers":

**Voice** (`src/voice/index.ts` — `SpeechToText` / `TextToSpeech`)
- STT: Whisper (server) or browser Web Speech API (he-IL) for the PWA.
- TTS: ElevenLabs (Hebrew voice), browser speech synthesis, or native OS (already stubbed).
- Jarvis speaks back in Hebrew by default.

**Integrations** (`src/integrations/index.ts`)
- **Gmail** — read/draft/send (send stays behind confirmation).
- **Google Calendar** — turn reminders into real events.
- **Google Drive / local files** — extend the existing local file search.
- **Telegram / WhatsApp** — a chat front-end for Jarvis (Telegram bot first; WhatsApp via Baileys).
- **Construction project folders** — structured per-project views over `PROJECTS_ROOT`.

**Intelligence**
- Swap the rule-based classifier for an LLM intent+entity classifier behind the same
  `text → IntentResult` interface.
- Real reminder scheduling (cron / queue) so reminders actually fire.

---

## License

MIT.
