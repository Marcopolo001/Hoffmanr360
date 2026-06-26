// Shared types for Jarvis. Kept in one place so every module speaks the same
// language about intents, safety, memory and replies.

export type Locale = 'he' | 'en';

/** Every command Jarvis understands is mapped to one of these intents. */
export type Intent =
  | 'draft_message' // תנסח לי הודעה ללקוח
  | 'official_letter' // תכין לי מכתב רשמי
  | 'reminder' // תזכיר לי מחר להתקשר לאילן
  | 'project_summary' // תסכם לי את הפרויקט
  | 'find_file' // תמצא לי קובץ לפי שם
  | 'advise' // תסביר לי מה לעשות עכשיו
  | 'add_task'
  | 'list_tasks'
  | 'complete_task'
  | 'add_contact'
  | 'set_preference'
  | 'show_memory'
  | 'send_message' // sensitive → needs confirmation
  | 'delete_file' // sensitive → needs confirmation
  | 'payment' // sensitive → blocked entirely
  | 'help'
  | 'unknown';

export interface IntentResult {
  intent: Intent;
  confidence: number; // 0..1
  /** Loose, best-effort slot extraction. Keys depend on the intent. */
  entities: Record<string, string | undefined>;
  rawText: string;
  locale: Locale;
}

/**
 * How dangerous an action is:
 *  - safe:    execute immediately
 *  - confirm: ask the user before doing it (irreversible / outward-facing)
 *  - blocked: never do it automatically (payments, legal/financial commitments)
 */
export type Sensitivity = 'safe' | 'confirm' | 'blocked';

/** A side-effecting action that the safety layer guards. */
export interface PendingAction {
  type: string; // e.g. 'send_email', 'delete_file', 'payment'
  description: string; // human (Hebrew) description, shown when confirming
  payload: Record<string, unknown>;
}

/** Normalised result every tool returns. */
export interface ToolResult {
  text: string;
  suggestion?: string;
  data?: unknown;
  /** When present, the assistant must confirm before executing. */
  pendingConfirmation?: PendingAction;
}

/** What the assistant hands back to the UI/CLI. */
export interface Reply {
  text: string;
  suggestion?: string;
  data?: unknown;
  awaitingConfirmation?: boolean;
}

// ── Memory schema ─────────────────────────────────────────────────────────────

export interface Contact {
  name: string;
  phone?: string;
  email?: string;
  role?: string; // e.g. "לקוח", "קבלן משנה", "אדריכל"
  notes?: string;
}

export interface Project {
  name: string;
  client?: string;
  status?: string; // e.g. "בתכנון", "בביצוע", "הושלם"
  notes: string[];
  updatedAt: string;
}

export interface Task {
  id: string;
  text: string;
  done: boolean;
  due?: string; // ISO date or free text like "מחר"
  createdAt: string;
}

export interface Reminder {
  id: string;
  text: string;
  when: string; // free text / ISO; real scheduling arrives in phase 2
  createdAt: string;
}

export interface MemoryData {
  preferences: Record<string, string>;
  writingStyle: string;
  contacts: Contact[];
  projects: Project[];
  tasks: Task[];
  reminders: Reminder[];
}

/**
 * The memory contract the tools depend on. Both the file-backed MemoryStore
 * (CLI) and the in-browser memory (PWA) implement it — so the exact same tools
 * run unchanged in both environments.
 */
export interface IMemory {
  getWritingStyle(): string;
  setWritingStyle(style: string): void;
  setPreference(key: string, value: string): void;
  getPreferences(): Record<string, string>;
  addContact(contact: Contact): void;
  findContact(name: string): Contact | undefined;
  listContacts(): Contact[];
  upsertProject(name: string, patch?: Partial<Omit<Project, 'name'>>): Project;
  findProject(name: string): Project | undefined;
  listProjects(): Project[];
  addTask(text: string, due?: string): Task;
  openTasks(): Task[];
  completeTask(idOrText: string): Task | undefined;
  addReminder(text: string, when: string): Reminder;
  listReminders(): Reminder[];
  snapshot(): MemoryData;
}
