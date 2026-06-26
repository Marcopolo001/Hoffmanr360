import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { logger } from '../logger.js';

/**
 * Integration stubs. Each is the seam where a real connector will live (Gmail,
 * Calendar, Drive/local files, Telegram/WhatsApp). For the MVP they either do a
 * genuinely useful local thing (file search over PROJECTS_ROOT) or return a
 * clear "not connected yet" message — never a silent failure, never a real
 * outward action without the safety layer's approval.
 */

export interface ActionOutcome {
  ok: boolean;
  message: string;
}

export const gmail = {
  async send(to: string, subject: string, body: string): Promise<ActionOutcome> {
    logger.info('gmail.send (stub)', { to, subject, bodyLength: body.length });
    return {
      ok: false,
      message: `החיבור ל-Gmail עדיין לא הוגדר (שלב 2). ההודעה ל"${to}" מוכנה לשליחה ושמורה.`,
    };
  },
};

export const messaging = {
  async send(channel: string, to: string, body: string): Promise<ActionOutcome> {
    logger.info('messaging.send (stub)', { channel, to, bodyLength: body.length });
    return {
      ok: false,
      message: `החיבור ל-${channel} עדיין לא הוגדר (שלב 2). ההודעה ל"${to}" מוכנה.`,
    };
  },
};

export const calendar = {
  async createEvent(title: string, when: string): Promise<ActionOutcome> {
    logger.info('calendar.createEvent (stub)', { title, when });
    return {
      ok: false,
      message: `החיבור ליומן Google עדיין לא הוגדר (שלב 2). האירוע "${title}" (${when}) נשמר מקומית כתזכורת.`,
    };
  },
};

export const drive = {
  /**
   * Search for files by (partial) name. Works locally today if PROJECTS_ROOT is
   * set — this is the construction "project folders" use case. Read-only and
   * safe; deletion goes through the safety layer separately.
   */
  async findByName(name: string): Promise<{ matches: string[]; searched: boolean }> {
    const root = config.integrations.projectsRoot;
    if (!root || !name) return { matches: [], searched: false };
    const needle = name.toLowerCase();
    const matches: string[] = [];
    walk(root, 0, (file) => {
      if (path.basename(file).toLowerCase().includes(needle)) matches.push(file);
    });
    return { matches: matches.slice(0, 25), searched: true };
  },

  async deleteFile(filePath: string): Promise<ActionOutcome> {
    // Only ever reached AFTER the safety layer has confirmed with the user.
    try {
      if (!fs.existsSync(filePath)) return { ok: false, message: `הקובץ לא נמצא: ${filePath}` };
      fs.rmSync(filePath);
      logger.warn('drive.deleteFile executed', { filePath });
      return { ok: true, message: `נמחק: ${filePath}` };
    } catch (err) {
      logger.error('drive.deleteFile failed', `${err}`);
      return { ok: false, message: `מחיקה נכשלה: ${err}` };
    }
  },
};

function walk(dir: string, depth: number, onFile: (file: string) => void): void {
  if (depth > 6) return; // guard against very deep trees
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      walk(full, depth + 1, onFile);
    } else {
      onFile(full);
    }
  }
}
