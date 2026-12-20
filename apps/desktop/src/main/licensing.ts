import crypto from 'crypto';
import type { Database as DatabaseInstance } from 'better-sqlite3-multiple-ciphers';
import type { LicenseStatus } from '@ghostbrain/shared-types';
import { getDatabase } from './db/index.js';

export type EntitlementTier = 'FREE_STARTER' | 'PERSONAL' | 'CLOUD_PLUS' | 'CLINIC';

export interface LicensePayload {
  tier: EntitlementTier | 'CLOUD+';
  exp: number;
  email: string;
  iat?: number;
  sub?: string;
}

export interface ExtendedLicenseStatus extends LicenseStatus {
  effectiveTier: EntitlementTier;
  email?: string;
  folderLimit: number | null;
  checkoutUrl: string;
}

/**
 * Official GhostBrain Ed25519 Public Key (SPKI DER Base64)
 * Can be overridden via GHOSTBRAIN_LICENSE_PUBLIC_KEY for staging/testing.
 */
export const DEFAULT_ED25519_PUBLIC_KEY_SPKI_B64 =
  'MCowBQYDK2VwAyEArcW0nBujkHoQU13m0GU5oVMPaacnMBA7cF1SYIaTB/k=';

export const DODO_CHECKOUT_URL =
  process.env.GHOSTBRAIN_DODO_CHECKOUT_URL || 'https://ghostbrain.kamalmoayed.workers.dev/#pricing';

function resolvePublicKeyObject(): crypto.KeyObject {
  const raw = (process.env.GHOSTBRAIN_LICENSE_PUBLIC_KEY || DEFAULT_ED25519_PUBLIC_KEY_SPKI_B64).trim();
  if (raw.startsWith('-----BEGIN')) {
    return crypto.createPublicKey(raw);
  }
  const der = Buffer.from(raw, 'base64');
  if (der.length === 32) {
    // Raw 32-byte Ed25519 public key -> wrap with RFC 8410 SPKI prefix
    const spkiPrefix = Buffer.from('302a300506032b6570032100', 'hex');
    return crypto.createPublicKey({
      key: Buffer.concat([spkiPrefix, der]),
      format: 'der',
      type: 'spki'
    });
  }
  return crypto.createPublicKey({
    key: der,
    format: 'der',
    type: 'spki'
  });
}

function normalizeTier(rawTier: string): EntitlementTier | null {
  const upper = String(rawTier || '').trim().toUpperCase();
  if (upper === 'PERSONAL') return 'PERSONAL';
  if (upper === 'CLOUD_PLUS' || upper === 'CLOUD+') return 'CLOUD_PLUS';
  if (upper === 'CLINIC') return 'CLINIC';
  return null;
}

function normalizeExpiryMs(exp: number): number {
  if (!Number.isFinite(exp) || exp <= 0) return 0;
  // Support both Unix seconds and Unix milliseconds
  return exp < 1e11 ? Math.round(exp * 1000) : Math.round(exp);
}

/**
 * Verifies a `GB1.<base64url_payload>.<base64url_signature>` offline license token
 * using Node's native Ed25519 `crypto.verify`.
 */
export function verifyLicenseToken(token: string): {
  valid: boolean;
  tier: EntitlementTier;
  email?: string;
  expMs?: number;
  error?: string;
} {
  if (!token || typeof token !== 'string') {
    return { valid: false, tier: 'FREE_STARTER', error: 'License key is empty.' };
  }

  const trimmed = token.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3 || parts[0] !== 'GB1') {
    return {
      valid: false,
      tier: 'FREE_STARTER',
      error: 'Invalid token format. Expected GB1.<payload>.<signature>.'
    };
  }

  const [, payloadB64Url, sigB64Url] = parts;
  if (!payloadB64Url || !sigB64Url) {
    return {
      valid: false,
      tier: 'FREE_STARTER',
      error: 'Malformed license key segments.'
    };
  }

  try {
    const pubKey = resolvePublicKeyObject();
    const signature = Buffer.from(sigB64Url, 'base64url');
    if (signature.length !== 64) {
      return {
        valid: false,
        tier: 'FREE_STARTER',
        error: 'Invalid Ed25519 signature length.'
      };
    }

    // Verify against canonical "GB1.<payload>" or raw "<payload>"
    const signedTranscript = Buffer.from(`GB1.${payloadB64Url}`, 'utf-8');
    const rawPayloadBuf = Buffer.from(payloadB64Url, 'utf-8');

    const isValidSig =
      crypto.verify(null, signedTranscript, pubKey, signature) ||
      crypto.verify(null, rawPayloadBuf, pubKey, signature);

    if (!isValidSig) {
      return {
        valid: false,
        tier: 'FREE_STARTER',
        error: 'Cryptographic Ed25519 signature verification failed.'
      };
    }

    const decodedJson = Buffer.from(payloadB64Url, 'base64url').toString('utf-8');
    const parsed = JSON.parse(decodedJson) as LicensePayload;
    const normalizedTier = normalizeTier(parsed.tier);

    if (!normalizedTier) {
      return {
        valid: false,
        tier: 'FREE_STARTER',
        error: `Unsupported license tier: ${String(parsed.tier)}`
      };
    }

    const expMs = normalizeExpiryMs(Number(parsed.exp));
    if (!expMs || expMs <= Date.now()) {
      return {
        valid: false,
        tier: 'FREE_STARTER',
        email: parsed.email,
        expMs,
        error: 'License key has expired.'
      };
    }

    if (!parsed.email || typeof parsed.email !== 'string') {
      return {
        valid: false,
        tier: 'FREE_STARTER',
        error: 'License payload is missing account email.'
      };
    }

    return {
      valid: true,
      tier: normalizedTier,
      email: parsed.email.trim(),
      expMs
    };
  } catch (err: any) {
    return {
      valid: false,
      tier: 'FREE_STARTER',
      error: err?.message || 'Failed to parse or verify license key.'
    };
  }
}

/**
 * Helper to sign a `GB1.<base64url_payload>.<base64url_signature>` token using a private key (for tests/CLI).
 */
export function signLicenseToken(
  payload: { tier: 'PERSONAL' | 'CLOUD_PLUS' | 'CLINIC'; exp: number; email: string },
  privateKeyDerOrPem: string
): string {
  const payloadB64Url = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const raw = privateKeyDerOrPem.trim();
  const privKey = raw.startsWith('-----BEGIN')
    ? crypto.createPrivateKey(raw)
    : crypto.createPrivateKey({
        key: Buffer.from(raw, 'base64'),
        format: 'der',
        type: 'pkcs8'
      });
  const sig = crypto.sign(null, Buffer.from(`GB1.${payloadB64Url}`, 'utf-8'), privKey);
  return `GB1.${payloadB64Url}.${sig.toString('base64url')}`;
}

function getSafeStorage(): { isEncryptionAvailable(): boolean; encryptString(s: string): Buffer; decryptString(b: Buffer): string } | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const electron = require('electron');
    if (electron?.safeStorage && typeof electron.safeStorage.isEncryptionAvailable === 'function') {
      return electron.safeStorage;
    }
  } catch {}
  return null;
}

export function saveLicenseToken(token: string, db: DatabaseInstance = getDatabase()): {
  success: boolean;
  status: ExtendedLicenseStatus;
  error?: string;
} {
  const verification = verifyLicenseToken(token);
  if (!verification.valid) {
    return {
      success: false,
      status: getActiveLicenseStatus(db),
      error: verification.error
    };
  }

  const trimmed = token.trim();
  const safeStorage = getSafeStorage();

  db.transaction(() => {
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      const encryptedB64 = safeStorage.encryptString(trimmed).toString('base64');
      db.prepare("INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('license_token_enc', ?)").run(encryptedB64);
      db.prepare("DELETE FROM schema_meta WHERE key = 'license_token'").run();
    } else {
      db.prepare("INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('license_token', ?)").run(trimmed);
      db.prepare("DELETE FROM schema_meta WHERE key = 'license_token_enc'").run();
    }
    db.prepare("INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('license_tier', ?)").run(verification.tier);
    db.prepare("INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('license_exp', ?)").run(String(verification.expMs || 0));
    db.prepare("INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('license_email', ?)").run(verification.email || '');
  })();

  return {
    success: true,
    status: getActiveLicenseStatus(db)
  };
}

export function loadStoredLicenseToken(db: DatabaseInstance = getDatabase()): string | null {
  try {
    const encRow = db
      .prepare("SELECT value FROM schema_meta WHERE key = 'license_token_enc'")
      .get() as { value?: string } | undefined;
    if (encRow?.value) {
      const safeStorage = getSafeStorage();
      if (safeStorage && safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(Buffer.from(encRow.value, 'base64'));
      }
    }
    const plainRow = db
      .prepare("SELECT value FROM schema_meta WHERE key = 'license_token'")
      .get() as { value?: string } | undefined;
    if (plainRow?.value) {
      return plainRow.value;
    }
  } catch {}
  return null;
}

export function getActiveLicenseStatus(db: DatabaseInstance = getDatabase()): ExtendedLicenseStatus {
  // Dev/Test override strictly restricted to non-packaged development & test environments
  const isProdPackaged = process.env.NODE_ENV === 'production' && !process.env.VITEST && Boolean((process as any).resourcesPath && !String((process as any).resourcesPath).includes('node_modules'));
  if (!isProdPackaged && (process.env.GHOSTBRAIN_DEV_LICENSE === '1' || process.env.GHOSTBRAIN_LICENSE_OVERRIDE)) {
    const rawOverride = (process.env.GHOSTBRAIN_LICENSE_OVERRIDE || 'PERSONAL').trim().toUpperCase();
    const effectiveTier: EntitlementTier =
      rawOverride === 'CLOUD+' || rawOverride === 'CLOUD_PLUS'
        ? 'CLOUD_PLUS'
        : rawOverride === 'CLINIC'
          ? 'CLINIC'
          : 'PERSONAL';
    const sharedTier: LicenseStatus['tier'] =
      effectiveTier === 'CLOUD_PLUS' ? 'CLOUD+' : effectiveTier === 'CLINIC' ? 'CLINIC' : 'PERSONAL';
    const oneYearFromNow = Date.now() + 365 * 24 * 60 * 60 * 1000;
    return {
      tier: sharedTier,
      effectiveTier,
      status: 'active',
      email: 'developer-override@ghostbrain.internal',
      validUntil: oneYearFromNow,
      updatesUntil: oneYearFromNow,
      folderLimit: null,
      checkoutUrl: DODO_CHECKOUT_URL
    };
  }

  const storedToken = loadStoredLicenseToken(db);
  if (storedToken) {
    const verified = verifyLicenseToken(storedToken);
    if (verified.valid && verified.expMs) {
      const sharedTier: LicenseStatus['tier'] =
        verified.tier === 'CLOUD_PLUS' ? 'CLOUD+' : verified.tier === 'CLINIC' ? 'CLINIC' : 'PERSONAL';
      return {
        tier: sharedTier,
        effectiveTier: verified.tier,
        status: 'active',
        email: verified.email,
        validUntil: verified.expMs,
        updatesUntil: verified.expMs,
        folderLimit: null,
        checkoutUrl: DODO_CHECKOUT_URL
      };
    }
  }

  // Default to FREE_STARTER (1 watched folder limit)
  return {
    tier: 'PERSONAL',
    effectiveTier: 'FREE_STARTER',
    status: 'unlicensed',
    folderLimit: 1,
    checkoutUrl: DODO_CHECKOUT_URL
  };
}

export function assertCanAddWatchedFolder(db: DatabaseInstance = getDatabase(), targetPath?: string): void {
  const status = getActiveLicenseStatus(db);
  if (status.effectiveTier !== 'FREE_STARTER') {
    return;
  }

  try {
    if (targetPath) {
      const normalizedTarget = targetPath.replace(/\\/g, '/').toLowerCase();
      const existing = db
        .prepare("SELECT id FROM watched_folders WHERE LOWER(replace(abs_path, '\\', '/')) = ?")
        .get(normalizedTarget);
      if (existing) {
        return;
      }
    }

    const row = db
      .prepare("SELECT COUNT(1) as count FROM watched_folders WHERE is_enabled = 1 AND label != 'Welcome-Workspace' AND LOWER(abs_path) NOT LIKE '%welcome-workspace%'")
      .get() as { count: number } | undefined;
    const currentFolders = Number(row?.count || 0);
    if (currentFolders >= 1) {
      throw new Error(
        'Free Starter tier is limited to 1 watched folder. Please upgrade your license to add more.'
      );
    }
  } catch (err: any) {
    if (err?.message?.includes('Free Starter tier is limited to 1 watched folder')) {
      throw err;
    }
  }
}

