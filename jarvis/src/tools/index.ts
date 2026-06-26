import type { Intent } from '../types.js';
import type { Tool } from './types.js';
import {
  draftMessageTool,
  officialLetterTool,
  sendMessageTool,
  paymentTool,
} from './communication.js';
import { reminderTool, addTaskTool, listTasksTool, completeTaskTool } from './tasks.js';
import {
  projectSummaryTool,
  addContactTool,
  setPreferenceTool,
  showMemoryTool,
} from './knowledge.js';
import { findFileTool, deleteFileTool } from './files.js';
import { adviseTool, helpTool } from './advice.js';

export type { Tool, ToolContext } from './types.js';

const ALL_TOOLS: Tool[] = [
  draftMessageTool,
  officialLetterTool,
  sendMessageTool,
  paymentTool,
  reminderTool,
  addTaskTool,
  listTasksTool,
  completeTaskTool,
  projectSummaryTool,
  addContactTool,
  setPreferenceTool,
  showMemoryTool,
  findFileTool,
  deleteFileTool,
  adviseTool,
  helpTool,
];

/** Registry that maps an intent to the tool that handles it. */
export class ToolRegistry {
  private byIntent = new Map<Intent, Tool>();

  constructor(tools: Tool[] = ALL_TOOLS) {
    for (const tool of tools) {
      for (const intent of tool.intents) {
        if (!this.byIntent.has(intent)) this.byIntent.set(intent, tool);
      }
    }
  }

  resolve(intent: Intent): Tool | undefined {
    return this.byIntent.get(intent);
  }
}
