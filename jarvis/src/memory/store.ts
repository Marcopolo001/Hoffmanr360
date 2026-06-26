import fs from 'node:fs';
import path from 'node:path';
import type {
  Contact,
  IMemory,
  MemoryData,
  Project,
  Reminder,
  Task,
} from '../types.js';
import { logger } from '../logger.js';

const EMPTY: MemoryData = {
  preferences: {},
  writingStyle:
    'ענייני, ישיר, חם ועסקי. בלי הסברים ארוכים אלא אם מבקשים. עברית תקנית.',
  contacts: [],
  projects: [],
  tasks: [],
  reminders: [],
};

/**
 * Simple, durable JSON-backed memory. Acts as Jarvis's local "database" for the
 * MVP: preferences, recurring contacts, project notes, open tasks, writing style.
 * Swappable for SQLite later without touching callers.
 */
export class MemoryStore implements IMemory {
  private data: MemoryData;

  constructor(private file: string) {
    this.data = this.load();
  }

  private load(): MemoryData {
    try {
      if (fs.existsSync(this.file)) {
        const raw = JSON.parse(fs.readFileSync(this.file, 'utf8')) as Partial<MemoryData>;
        // Merge with defaults so older files gain new fields gracefully.
        return { ...structuredClone(EMPTY), ...raw } as MemoryData;
      }
    } catch (err) {
      logger.error('memory load failed, starting fresh', `${err}`);
    }
    return structuredClone(EMPTY);
  }

  private persist(): void {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2));
    } catch (err) {
      logger.error('memory persist failed', `${err}`);
    }
  }

  // ── Preferences & style ─────────────────────────────────────────────────────
  getWritingStyle(): string {
    return this.data.writingStyle;
  }
  setWritingStyle(style: string): void {
    this.data.writingStyle = style;
    this.persist();
  }
  setPreference(key: string, value: string): void {
    this.data.preferences[key] = value;
    this.persist();
  }
  getPreferences(): Record<string, string> {
    return { ...this.data.preferences };
  }

  // ── Contacts ────────────────────────────────────────────────────────────────
  addContact(contact: Contact): void {
    const existing = this.findContact(contact.name);
    if (existing) Object.assign(existing, contact);
    else this.data.contacts.push(contact);
    this.persist();
  }
  findContact(name: string): Contact | undefined {
    const n = name.trim().toLowerCase();
    return this.data.contacts.find((c) => c.name.toLowerCase().includes(n));
  }
  listContacts(): Contact[] {
    return [...this.data.contacts];
  }

  // ── Projects ────────────────────────────────────────────────────────────────
  upsertProject(name: string, patch: Partial<Omit<Project, 'name'>> = {}): Project {
    let project = this.findProject(name);
    if (!project) {
      project = { name, notes: [], updatedAt: new Date().toISOString() };
      this.data.projects.push(project);
    }
    if (patch.client !== undefined) project.client = patch.client;
    if (patch.status !== undefined) project.status = patch.status;
    if (patch.notes) project.notes.push(...patch.notes);
    project.updatedAt = new Date().toISOString();
    this.persist();
    return project;
  }
  findProject(name: string): Project | undefined {
    const n = name.trim().toLowerCase();
    return this.data.projects.find((p) => p.name.toLowerCase().includes(n));
  }
  listProjects(): Project[] {
    return [...this.data.projects];
  }

  // ── Tasks ───────────────────────────────────────────────────────────────────
  addTask(text: string, due?: string): Task {
    const task: Task = {
      id: nextId('t'),
      text,
      done: false,
      due,
      createdAt: new Date().toISOString(),
    };
    this.data.tasks.push(task);
    this.persist();
    return task;
  }
  openTasks(): Task[] {
    return this.data.tasks.filter((t) => !t.done);
  }
  completeTask(idOrText: string): Task | undefined {
    const needle = idOrText.trim().toLowerCase();
    const task =
      this.data.tasks.find((t) => t.id === idOrText) ??
      this.data.tasks.find((t) => !t.done && t.text.toLowerCase().includes(needle));
    if (task) {
      task.done = true;
      this.persist();
    }
    return task;
  }

  // ── Reminders ───────────────────────────────────────────────────────────────
  addReminder(text: string, when: string): Reminder {
    const reminder: Reminder = {
      id: nextId('r'),
      text,
      when,
      createdAt: new Date().toISOString(),
    };
    this.data.reminders.push(reminder);
    this.persist();
    return reminder;
  }
  listReminders(): Reminder[] {
    return [...this.data.reminders];
  }

  /** Read-only snapshot, for "what do you remember about me" type queries. */
  snapshot(): MemoryData {
    return structuredClone(this.data);
  }
}

let counter = 0;
function nextId(prefix: string): string {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter}`;
}
