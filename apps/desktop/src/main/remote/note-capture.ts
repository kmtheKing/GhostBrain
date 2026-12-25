import path from 'node:path';
import { AppOperationalError, toUserSafeError, type IpcResult } from '../errors.js';
import { WorkerManager } from '../workers/worker-manager.js';

export const QUICK_NOTE_PREFIX = '[[GHOSTBRAIN_NOTE]]';

export interface ParsedQuickNote {
  title: string;
  body: string;
}

export interface SavedQuickNoteResult {
  fileName: string;
  savedPath: string;
  relLabel: string;
}

export function isQuickCaptureNoteCommand(text: string): boolean {
  return typeof text === 'string' && text.trimStart().startsWith(QUICK_NOTE_PREFIX);
}

export function parseQuickCaptureNote(raw: string): ParsedQuickNote {
  const payload = String(raw || '')
    .trimStart()
    .slice(QUICK_NOTE_PREFIX.length)
    .trim();

  try {
    const parsed = JSON.parse(payload);
    if (parsed && typeof parsed === 'object') {
      const title = String(parsed.title || '').trim().slice(0, 120) || 'Quick Note';
      const body = String(parsed.body || '').trim();
      return { title, body };
    }
  } catch {}

  const lines = payload.split(/\r?\n/);
  const first = (lines[0] || '').trim();
  if (lines.length > 1 && first.length <= 80) {
    return { title: first || 'Quick Note', body: lines.slice(1).join('\n').trim() };
  }
  return { title: 'Quick Note', body: payload };
}

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function timestampStamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
}

/**
 * Saves an encrypted mobile quick-capture note as a timestamped .md file inside the user's watched folder.
 * Returns a Day 1 unified IpcResult envelope without leaking stack traces or internal codes.
 */
export async function saveEncryptedQuickNote(
  db: any,
  rawCommand: string
): Promise<IpcResult<SavedQuickNoteResult>> {
  try {
    const note = parseQuickCaptureNote(rawCommand);
    if (!note.body) {
      throw new AppOperationalError(
        'UNKNOWN_ERROR',
        'Please enter some note text before sending it to your PC.',
        { actionLabel: 'Try Again', retryable: true }
      );
    }

    const rows = (db?.prepare?.('SELECT abs_path, label FROM watched_folders WHERE is_enabled = 1 ORDER BY id ASC')?.all?.() || []) as Array<{
      abs_path: string;
      label?: string;
    }>;

    if (!rows.length) {
      throw new AppOperationalError(
        'FILE_ACCESS_DENIED',
        'No watched folder is configured on your PC yet. Add a folder in GhostBrain Desktop to save remote notes.',
        { actionLabel: 'Open Folders', retryable: false }
      );
    }

    // Prefer the first user-added folder over the auto-seeded Welcome-Workspace
    const targetFolderRow =
      rows.find((r) => !/[\\/]Welcome-Workspace$/i.test(String(r.abs_path || ''))) || rows[0];
    const targetFolder = path.resolve(targetFolderRow.abs_path);

    const slug = slugifyTitle(note.title);
    const fileName = slug
      ? `Quick-Note-${timestampStamp()}-${slug}.md`
      : `Quick-Note-${timestampStamp()}.md`;
    const savedPath = path.join(targetFolder, fileName);

    const markdown = [
      `# ${note.title}`,
      '',
      `_Captured from GhostBrain Remote on ${new Date().toISOString()}_`,
      '',
      note.body,
      ''
    ].join('\n');

    await WorkerManager.getInstance().writeFile(savedPath, markdown);

    const relLabel = path.join(targetFolderRow.label || path.basename(targetFolder), fileName);
    return {
      ok: true,
      data: { fileName, savedPath, relLabel }
    };
  } catch (err) {
    return {
      ok: false,
      error: toUserSafeError(err, 'files')
    };
  }
}
