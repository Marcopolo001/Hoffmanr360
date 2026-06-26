import type {
  Contact,
  IMemory,
  MemoryData,
  Project,
  Reminder,
  Task,
} from '../../src/types.js';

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
 * In-memory implementation of the same IMemory contract the CLI's MemoryStore
 * uses — so every tool runs unchanged in the browser. Persistence is the app's
 * job (localStorage via load()/dump()); this class never touches the filesystem.
 */
export class BrowserMemory implements IMemory {
  private data: MemoryData;
  private counter = 0;

  constructor(initial?: MemoryData) {
    this.data = initial ? { ...structuredClone(EMPTY), ...initial } : structuredClone(EMPTY);
  }

  private id(prefix: string): string {
    this.counter += 1;
    return `${prefix}${Date.now().toString(36)}${this.counter}`;
  }

  // Preferences & style
  getWritingStyle(): string {
    return this.data.writingStyle;
  }
  setWritingStyle(style: string): void {
    this.data.writingStyle = style;
  }
  setPreference(key: string, value: string): void {
    this.data.preferences[key] = value;
  }
  getPreferences(): Record<string, string> {
    return { ...this.data.preferences };
  }

  // Contacts
  addContact(contact: Contact): void {
    const existing = this.findContact(contact.name);
    if (existing) Object.assign(existing, contact);
    else this.data.contacts.push(contact);
  }
  findContact(name: string): Contact | undefined {
    const n = name.trim().toLowerCase();
    return this.data.contacts.find((c) => c.name.toLowerCase().includes(n));
  }
  listContacts(): Contact[] {
    return [...this.data.contacts];
  }

  // Projects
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
    return project;
  }
  findProject(name: string): Project | undefined {
    const n = name.trim().toLowerCase();
    return this.data.projects.find((p) => p.name.toLowerCase().includes(n));
  }
  listProjects(): Project[] {
    return [...this.data.projects];
  }

  // Tasks
  addTask(text: string, due?: string): Task {
    const task: Task = {
      id: this.id('t'),
      text,
      done: false,
      due,
      createdAt: new Date().toISOString(),
    };
    this.data.tasks.push(task);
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
    if (task) task.done = true;
    return task;
  }

  // Reminders
  addReminder(text: string, when: string): Reminder {
    const reminder: Reminder = {
      id: this.id('r'),
      text,
      when,
      createdAt: new Date().toISOString(),
    };
    this.data.reminders.push(reminder);
    return reminder;
  }
  listReminders(): Reminder[] {
    return [...this.data.reminders];
  }

  snapshot(): MemoryData {
    return structuredClone(this.data);
  }

  /** Serialize for localStorage. */
  dump(): MemoryData {
    return structuredClone(this.data);
  }
}
