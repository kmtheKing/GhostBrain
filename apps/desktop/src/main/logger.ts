import fs from 'fs';
import os from 'os';
import path from 'path';

export const MAX_LOG_BYTES = 5 * 1024 * 1024; // 5 MB rotation threshold

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  ts: string;
  level: LogLevel;
  scope: string;
  message: string;
  code?: string;
  stack?: string;
  meta?: Record<string, unknown>;
}

let configuredUserDataDir: string | null = null;
let processHandlersInstalled = false;

export function setLoggerUserDataDir(userDataDir: string): void {
  if (userDataDir && userDataDir.trim()) {
    configuredUserDataDir = path.resolve(userDataDir);
  }
}

export function getLogFilePath(customLogPath?: string): string {
  if (customLogPath) return path.resolve(customLogPath);
  if (configuredUserDataDir) {
    return path.join(configuredUserDataDir, 'logs', 'app.log');
  }
  if (process.env.GHOSTBRAIN_DATA_DIR) {
    return path.join(path.resolve(process.env.GHOSTBRAIN_DATA_DIR), 'logs', 'app.log');
  }
  return path.join(os.tmpdir(), 'ghostbrain', 'logs', 'app.log');
}

function rotateIfNeeded(logPath: string, incomingBytes: number, maxBytes: number): void {
  if (!fs.existsSync(logPath)) return;
  try {
    const stat = fs.statSync(logPath);
    if (stat.size + incomingBytes > maxBytes) {
      const backupPath = `${logPath}.1`;
      if (fs.existsSync(backupPath)) {
        try {
          fs.unlinkSync(backupPath);
        } catch {}
      }
      fs.renameSync(logPath, backupPath);
    }
  } catch {
    // Ignore rotation errors so logging never crashes the app
  }
}

export function writeLogEntry(
  level: LogLevel,
  scope: string,
  errOrMsg: unknown,
  meta?: Record<string, unknown>,
  customLogPath?: string,
  maxBytes: number = MAX_LOG_BYTES
): LogEntry | null {
  try {
    const logPath = getLogFilePath(customLogPath);
    const logDir = path.dirname(logPath);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    let message: string;
    let code: string | undefined;
    let stack: string | undefined;

    if (errOrMsg instanceof Error) {
      message = errOrMsg.message || errOrMsg.name;
      stack = errOrMsg.stack;
      const errCode = (errOrMsg as { code?: unknown }).code;
      if (typeof errCode === 'string' || typeof errCode === 'number') {
        code = String(errCode);
      }
    } else if (typeof errOrMsg === 'string') {
      message = errOrMsg;
    } else if (errOrMsg && typeof errOrMsg === 'object') {
      const rec = errOrMsg as Record<string, unknown>;
      message = typeof rec.message === 'string' ? rec.message : JSON.stringify(errOrMsg);
      if (typeof rec.code === 'string' || typeof rec.code === 'number') {
        code = String(rec.code);
      }
      if (typeof rec.stack === 'string') {
        stack = rec.stack;
      }
    } else {
      message = String(errOrMsg);
    }

    const entry: LogEntry = {
      ts: new Date().toISOString(),
      level,
      scope,
      message,
      ...(code ? { code } : {}),
      ...(stack ? { stack } : {}),
      ...(meta && Object.keys(meta).length > 0 ? { meta } : {})
    };

    const line = JSON.stringify(entry) + '\n';
    const byteLength = Buffer.byteLength(line, 'utf8');
    rotateIfNeeded(logPath, byteLength, maxBytes);
    fs.appendFileSync(logPath, line, 'utf8');
    return entry;
  } catch {
    return null;
  }
}

export const logger = {
  info: (scope: string, message: unknown, meta?: Record<string, unknown>) =>
    writeLogEntry('info', scope, message, meta),
  warn: (scope: string, message: unknown, meta?: Record<string, unknown>) =>
    writeLogEntry('warn', scope, message, meta),
  error: (scope: string, err: unknown, meta?: Record<string, unknown>) =>
    writeLogEntry('error', scope, err, meta),
  getLogFilePath
};

export function installProcessErrorHandlers(): void {
  if (processHandlersInstalled) return;
  processHandlersInstalled = true;

  process.on('uncaughtException', (err) => {
    logger.error('process:uncaughtException', err);
    try {
      console.error('[Main] Uncaught exception logged silently to app.log');
    } catch {}
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('process:unhandledRejection', reason);
    try {
      console.error('[Main] Unhandled promise rejection logged silently to app.log');
    } catch {}
  });
}
