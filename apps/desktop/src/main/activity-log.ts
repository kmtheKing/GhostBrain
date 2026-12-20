import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { app } from 'electron';
import type { ActivityCategory, ActivityEvent } from '@ghostbrain/shared-types';

export type ActivityInput = Omit<ActivityEvent, 'id' | 'createdAt'> & {
  id?: string;
  createdAt?: number;
};

const MAX_ENTRIES = 500;
const COMPACT_THRESHOLD = 550;

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function resolveLogPath(): string {
  return path.join(app.getPath('userData'), 'activity-log.jsonl');
}

function ensureParentDir(filePath: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readAllEvents(filePath: string): ActivityEvent[] {
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const lines = raw.split(/\r?\n/);
    const parsed: ActivityEvent[] = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const obj = JSON.parse(line) as ActivityEvent;
        if (obj && typeof obj.id === 'string' && typeof obj.title === 'string' && typeof obj.category === 'string') {
          parsed.push(obj);
        }
      } catch {
        // Skip malformed lines cleanly
      }
    }
    return parsed;
  } catch {
    return [];
  }
}

const VALID_CATEGORIES = new Set<ActivityCategory>(['indexed', 'modified', 'search', 'model', 'system']);
const VALID_STATUSES = new Set<NonNullable<ActivityEvent['status']>>(['ok', 'info', 'warning']);

export function recordActivity(input: ActivityInput): ActivityEvent {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Invalid activity payload');
  }
  const category: ActivityCategory = VALID_CATEGORIES.has(input.category) ? input.category : 'system';
  const status: NonNullable<ActivityEvent['status']> =
    input.status && VALID_STATUSES.has(input.status) ? input.status : 'ok';
  const title = sanitizeText(input.title, 120);
  const detail = sanitizeText(input.detail, 260);
  const targetPath = sanitizeText(input.targetPath, 500);
  const messageId = sanitizeText(input.messageId, 120);

  // Always generate ID server-side to prevent spoofing or collisions from renderer callers
  const entry: ActivityEvent = {
    id: `act-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    category,
    title: title || 'Workspace updated',
    ...(detail ? { detail } : {}),
    ...(targetPath ? { targetPath } : {}),
    ...(messageId ? { messageId } : {}),
    status,
    createdAt: typeof input.createdAt === 'number' && Number.isFinite(input.createdAt) ? input.createdAt : Date.now()
  };

  try {
    const filePath = resolveLogPath();
    ensureParentDir(filePath);
    fs.appendFileSync(filePath, `${JSON.stringify(entry)}\n`, 'utf-8');

    // Periodically cap file size to prevent unbounded growth
    const events = readAllEvents(filePath);
    if (events.length > COMPACT_THRESHOLD) {
      const kept = events.slice(-MAX_ENTRIES);
      fs.writeFileSync(filePath, kept.map((item) => JSON.stringify(item)).join('\n') + '\n', 'utf-8');
    }
  } catch {
    // Activity logging must never crash primary workflows
  }

  return entry;
}

export function listActivity(options?: {
  category?: ActivityCategory | 'all';
  limit?: number;
}): ActivityEvent[] {
  try {
    const filePath = resolveLogPath();
    let events = readAllEvents(filePath);
    const category = options?.category;
    if (category && category !== 'all') {
      events = events.filter((e) => e.category === category);
    }
    const limit =
      typeof options?.limit === 'number' && Number.isFinite(options.limit) && options.limit > 0
        ? Math.min(options.limit, MAX_ENTRIES)
        : 200;
    return events.sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
  } catch {
    return [];
  }
}

export function clearActivity(): boolean {
  try {
    const filePath = resolveLogPath();
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    return true;
  } catch {
    return false;
  }
}
