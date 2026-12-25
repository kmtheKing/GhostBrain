export type ErrorCode =
  | 'MODEL_DOWNLOAD_NETWORK'
  | 'MODEL_DOWNLOAD_DISK_SPACE'
  | 'MODEL_DOWNLOAD_CORRUPT'
  | 'MODEL_OUT_OF_MEMORY'
  | 'FILE_ACCESS_DENIED'
  | 'REMOTE_RELAY_OFFLINE'
  | 'REMOTE_PAIRING_EXPIRED'
  | 'LICENSE_INVALID'
  | 'UNKNOWN_ERROR';

export interface UserSafeError {
  code: ErrorCode;
  userMessage: string;
  actionLabel?: string;
  retryable: boolean;
}

export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: UserSafeError };

export const USER_ERROR_DICTIONARY: Readonly<Record<ErrorCode, UserSafeError>> = {
  MODEL_DOWNLOAD_NETWORK: {
    code: 'MODEL_DOWNLOAD_NETWORK',
    userMessage:
      "We couldn't reach the model server. Check your internet connection and try again — any progress made so far has been saved.",
    actionLabel: 'Retry Download',
    retryable: true
  },
  MODEL_DOWNLOAD_DISK_SPACE: {
    code: 'MODEL_DOWNLOAD_DISK_SPACE',
    userMessage:
      "There isn't enough free disk space on your drive to save this AI model. Free up some storage space or choose a smaller model tier.",
    actionLabel: 'Switch to Mid Model',
    retryable: false
  },
  MODEL_DOWNLOAD_CORRUPT: {
    code: 'MODEL_DOWNLOAD_CORRUPT',
    userMessage:
      'The downloaded model file appeared incomplete or damaged and was safely removed. Please try downloading it again.',
    actionLabel: 'Retry Download',
    retryable: true
  },
  MODEL_OUT_OF_MEMORY: {
    code: 'MODEL_OUT_OF_MEMORY',
    userMessage:
      "Your computer doesn't have enough free memory right now to load this AI model while keeping your other apps smooth. Close unused apps or switch to a lighter model.",
    actionLabel: 'Switch to Mid Model',
    retryable: true
  },
  FILE_ACCESS_DENIED: {
    code: 'FILE_ACCESS_DENIED',
    userMessage:
      "GhostBrain doesn't have permission to open that folder or file. Make sure it isn't locked by another program and try choosing a folder in your Documents.",
    actionLabel: 'Choose Another Folder',
    retryable: true
  },
  REMOTE_RELAY_OFFLINE: {
    code: 'REMOTE_RELAY_OFFLINE',
    userMessage:
      "Your desktop isn't reachable right now. Make sure GhostBrain is open on your PC and connected to the network.",
    actionLabel: 'Reconnect',
    retryable: true
  },
  REMOTE_PAIRING_EXPIRED: {
    code: 'REMOTE_PAIRING_EXPIRED',
    userMessage:
      'That pairing code has expired or was already used. Create a fresh invitation in Connected Devices on your PC.',
    actionLabel: 'Enter New Code',
    retryable: true
  },
  LICENSE_INVALID: {
    code: 'LICENSE_INVALID',
    userMessage:
      "That license key couldn't be verified, or your current Free Starter plan has reached its 1-folder limit. Double-check your key or review your plan.",
    actionLabel: 'Check License Key',
    retryable: false
  },
  UNKNOWN_ERROR: {
    code: 'UNKNOWN_ERROR',
    userMessage:
      'Something unexpected interrupted that action. Your files and conversations are safe — please try again.',
    actionLabel: 'Try Again',
    retryable: true
  }
};

export class AppOperationalError extends Error {
  public readonly code: ErrorCode;
  public readonly meta?: Record<string, unknown>;
  public readonly userSafeError: UserSafeError;

  constructor(code: ErrorCode, devMessage?: string, meta?: Record<string, unknown>, cause?: unknown) {
    super(devMessage || code, cause !== undefined ? { cause } : undefined);
    this.name = 'AppOperationalError';
    this.code = code;
    this.meta = meta;
    this.userSafeError = { ...USER_ERROR_DICTIONARY[code] };
  }
}

export function isUserSafeError(value: unknown): value is UserSafeError {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.code === 'string' &&
    Object.prototype.hasOwnProperty.call(USER_ERROR_DICTIONARY, candidate.code) &&
    typeof candidate.userMessage === 'string' &&
    typeof candidate.retryable === 'boolean'
  );
}

export function isIpcResult<T = unknown>(value: unknown): value is IpcResult<T> {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.ok === true && Object.prototype.hasOwnProperty.call(candidate, 'data')) {
    return true;
  }
  if (candidate.ok === false && isUserSafeError(candidate.error)) {
    return true;
  }
  return false;
}

export function classifyErrorCode(err: unknown, contextHint?: string): ErrorCode {
  if (err instanceof AppOperationalError) {
    return err.code;
  }

  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    if (isUserSafeError(rec.userSafeError)) {
      return rec.userSafeError.code;
    }
    if (typeof rec.code === 'string' && Object.prototype.hasOwnProperty.call(USER_ERROR_DICTIONARY, rec.code)) {
      return rec.code as ErrorCode;
    }
    if (rec.code === 'ENOSPC') return 'MODEL_DOWNLOAD_DISK_SPACE';
    if (rec.code === 'EACCES' || rec.code === 'EPERM' || rec.code === 'EBUSY') return 'FILE_ACCESS_DENIED';
    if (rec.code === 'ENOTFOUND' || rec.code === 'ECONNRESET' || rec.code === 'ETIMEDOUT' || rec.code === 'ECONNREFUSED') {
      return contextHint && /relay|remote|pair/i.test(contextHint)
        ? 'REMOTE_RELAY_OFFLINE'
        : 'MODEL_DOWNLOAD_NETWORK';
    }
  }

  const text = String(err instanceof Error ? err.message : err ?? '');
  const hint = (contextHint || '').toLowerCase();

  if (/ENOSPC|insufficient disk space|not enough space|no space left/i.test(text)) {
    return 'MODEL_DOWNLOAD_DISK_SPACE';
  }
  if (/GGUF header|no GGUF|checksum mismatch|incomplete download|corrupt|invalid gguf|truncated/i.test(text)) {
    return 'MODEL_DOWNLOAD_CORRUPT';
  }
  if (/insufficient ram|headroom|OutOfDeviceMemory|out of memory|failed to allocate|oom\b|memory pressure/i.test(text)) {
    return 'MODEL_OUT_OF_MEMORY';
  }
  if (/EACCES|EPERM|EBUSY|access denied|permission denied|not currently watched|reparse|symlink|junction|hardlink/i.test(text)) {
    return 'FILE_ACCESS_DENIED';
  }
  if (/license|Free Starter tier is limited|\bGB1\b|Ed25519|entitlement/i.test(text)) {
    return 'LICENSE_INVALID';
  }
  if (/expired|already used|rejected the invitation|invalid.*code|complete GB|pairing code|revoked/i.test(text)) {
    return 'REMOTE_PAIRING_EXPIRED';
  }
  if (/offline|disconnected|Target peer|WebSocket|relay|not configured|proof|signature|fingerprint|WebCrypto/i.test(text)) {
    return 'REMOTE_RELAY_OFFLINE';
  }
  if (/fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT|ECONNREFUSED|network|HTTP\s*[45]\d\d|Failed to download|too many redirects|unreachable|timed out|timeout/i.test(text)) {
    if (/relay|remote|pair/.test(hint)) {
      return 'REMOTE_RELAY_OFFLINE';
    }
    return 'MODEL_DOWNLOAD_NETWORK';
  }

  return 'UNKNOWN_ERROR';
}

export function toUserSafeError(err: unknown, contextHint?: string): UserSafeError {
  if (isUserSafeError(err)) {
    return { ...USER_ERROR_DICTIONARY[err.code] };
  }
  if (err && typeof err === 'object') {
    const embedded = (err as Record<string, unknown>).userSafeError;
    if (isUserSafeError(embedded)) {
      return { ...USER_ERROR_DICTIONARY[embedded.code] };
    }
  }
  const code = classifyErrorCode(err, contextHint);
  return { ...USER_ERROR_DICTIONARY[code] };
}

export function attachUserSafeError(error: UserSafeError): Error & { userSafeError: UserSafeError; isUserSafe: true } {
  const safe = { ...USER_ERROR_DICTIONARY[error.code] };
  const err = new Error(safe.userMessage) as Error & { userSafeError: UserSafeError; isUserSafe: true };
  err.userSafeError = safe;
  err.isUserSafe = true;
  return err;
}

export function extractUserSafeError(err: unknown, contextHint?: string): UserSafeError {
  return toUserSafeError(err, contextHint);
}

/**
 * Logs structured developer diagnostics strictly to console.error and returns a calm,
 * end-user-safe error object with zero raw messages, codes, or stack traces in userMessage.
 */
export function logWebDiagnostic(
  scope: string,
  err: unknown,
  extra?: Record<string, unknown>
): UserSafeError {
  const safe = toUserSafeError(err, scope);
  try {
    console.error('[GhostBrain]', {
      ts: new Date().toISOString(),
      scope,
      classifiedCode: safe.code,
      extra,
      error: err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : err
    });
  } catch {
    // Never let logging throw
  }
  return safe;
}
