export interface LicenseClaimsKv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface Env {
  DODO_WEBHOOK_SECRET?: string;
  ED25519_PRIVATE_KEY: string;
  LICENSE_CLAIMS?: LicenseClaimsKv;
  ALLOWED_CLAIM_ORIGINS?: string;
  PERSONAL_PRODUCT_IDS?: string;
  CLOUD_PLUS_PRODUCT_IDS?: string;
  CLINIC_PRODUCT_IDS?: string;
}

export type LicenseTier = 'PERSONAL' | 'CLOUD_PLUS' | 'CLINIC';

export interface StoredLicenseClaim {
  tier: LicenseTier;
  token: string;
  expiresAt: string;
  exp: number;
  createdAt: string;
}

export interface DodoWebhookEvent {
  id?: string;
  type?: string;
  event_type?: string;
  data?: {
    id?: string;
    payment_id?: string;
    subscription_id?: string;
    product_id?: string;
    price_id?: string;
    plan_id?: string;
    tier?: string;
    customer?: {
      email?: string;
    };
    email?: string;
    subscription?: {
      subscription_id?: string;
      product_id?: string;
      price_id?: string;
      plan_id?: string;
      customer?: {
        email?: string;
      };
      current_period_end?: number | string;
    };
    expires_at?: number | string;
    current_period_end?: number | string;
  };
}

export const CLAIM_TTL_SECONDS = 7 * 24 * 60 * 60; // 604800 seconds (7 days)
export const WEBHOOK_TOLERANCE_SECONDS = 300; // 5 minutes
export const CLAIM_KEY_PREFIX = 'claim:';

const PAYMENT_ID_PATTERN = /^[A-Za-z0-9_.:-]{4,128}$/;

const DEFAULT_ALLOWED_CLAIM_ORIGINS = [
  'https://ghostbrain.kamalmoayed.workers.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
];

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64(b64: string): Uint8Array {
  let cleaned = (b64 || '')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/MC4CAQAwBQYDK@Vw/g, 'MC4CAQAwBQYDK2Vw') // Fix accidental Shift+2 typo in Ed25519 OID
    .replace(/[^A-Za-z0-9+/=_-]/g, '')
    .trim();

  // If it's a hex string (e.g. 32-byte raw seed = 64 hex chars, or 48-byte PKCS#8 = 96 hex chars)
  if (/^[0-9a-fA-F]{64}$/.test(cleaned) || /^[0-9a-fA-F]{96}$/.test(cleaned)) {
    const bytes = new Uint8Array(cleaned.length / 2);
    for (let i = 0; i < cleaned.length; i += 2) {
      bytes[i / 2] = parseInt(cleaned.slice(i, i + 2), 16);
    }
    return bytes;
  }

  // Strip existing terminal '=' padding before recalculating padding to prevent 3+ '=' signs
  cleaned = cleaned.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const remainder = cleaned.length % 4;
  const padded = remainder === 0 ? cleaned : cleaned + '='.repeat(4 - remainder);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return (bytes.buffer as ArrayBuffer).slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  const cleanA = a.trim();
  const cleanB = b.trim();
  if (cleanA.length !== cleanB.length || cleanA.length === 0) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < cleanA.length; i++) {
    diff |= cleanA.charCodeAt(i) ^ cleanB.charCodeAt(i);
  }
  return diff === 0;
}

export function decodeStandardWebhookSecret(secret: string): Uint8Array {
  const trimmed = (secret || '').trim();
  const rawBase64 = trimmed.startsWith('whsec_') ? trimmed.slice('whsec_'.length) : trimmed;
  if (!rawBase64) {
    throw new Error('Empty webhook secret');
  }
  return fromBase64(rawBase64);
}

export async function computeStandardWebhookSignature(
  webhookId: string,
  webhookTimestamp: string,
  rawBody: string,
  secret: string
): Promise<string> {
  const keyBytes = decodeStandardWebhookSecret(secret);
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const encoder = new TextEncoder();
  const signedContent = encoder.encode(`${webhookId}.${webhookTimestamp}.${rawBody}`);
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, signedContent);
  return toBase64(new Uint8Array(signatureBuffer));
}

export async function verifyStandardWebhookSignature(
  rawBody: string,
  headers: Headers,
  secret: string,
  nowMs: number = Date.now()
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const webhookId = (headers.get('webhook-id') || '').trim();
  const webhookTimestamp = (headers.get('webhook-timestamp') || '').trim();
  const webhookSignature = (headers.get('webhook-signature') || '').trim();

  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    return { ok: false, reason: 'missing_headers' };
  }

  if (!/^\d+$/.test(webhookTimestamp)) {
    return { ok: false, reason: 'invalid_timestamp' };
  }

  const tsSeconds = Number(webhookTimestamp);
  const nowSeconds = Math.floor(nowMs / 1000);
  if (Math.abs(nowSeconds - tsSeconds) > WEBHOOK_TOLERANCE_SECONDS) {
    return { ok: false, reason: 'timestamp_out_of_tolerance' };
  }

  let expectedBase64: string;
  try {
    expectedBase64 = await computeStandardWebhookSignature(
      webhookId,
      webhookTimestamp,
      rawBody,
      secret
    );
  } catch {
    return { ok: false, reason: 'secret_decode_error' };
  }

  const candidates = webhookSignature.split(/\s+/).filter(Boolean);
  for (const candidate of candidates) {
    if (!candidate.startsWith('v1,')) {
      continue;
    }
    const providedSig = candidate.slice(3);
    if (timingSafeEqual(providedSig, expectedBase64)) {
      return { ok: true };
    }
  }

  return { ok: false, reason: 'signature_mismatch' };
}

export function mapProductToTier(productOrPriceId: string, env: Env): LicenseTier {
  const normalized = (productOrPriceId || '').trim().toLowerCase();
  const clinicIds = (env.CLINIC_PRODUCT_IDS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const cloudPlusIds = (env.CLOUD_PLUS_PRODUCT_IDS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (clinicIds.includes(normalized) || normalized.includes('clinic') || normalized.includes('business')) {
    return 'CLINIC';
  }
  if (cloudPlusIds.includes(normalized) || normalized.includes('cloud_plus') || normalized.includes('cloud+')) {
    return 'CLOUD_PLUS';
  }
  return 'PERSONAL';
}

function buildClaimHeaders(request: Request, env: Env): Headers {
  const headers = new Headers();
  const origin = (request.headers.get('Origin') || '').trim();
  const extraOrigins = (env.ALLOWED_CLAIM_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed = new Set([...DEFAULT_ALLOWED_CLAIM_ORIGINS, ...extraOrigins]);

  if (origin && allowed.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }
  headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type');
  headers.set('Vary', 'Origin');
  headers.set('Cache-Control', 'no-store');
  return headers;
}

function jsonWithHeaders(body: unknown, status: number, headers: Headers): Response {
  const outHeaders = new Headers(headers);
  outHeaders.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers: outHeaders });
}

function extractPaymentId(body: DodoWebhookEvent): string {
  const data = body?.data;
  const candidate =
    data?.payment_id ||
    data?.id ||
    data?.subscription_id ||
    data?.subscription?.subscription_id ||
    body?.id ||
    '';
  return String(candidate).trim();
}

function isValidClaimRecord(value: unknown): value is StoredLicenseClaim {
  if (!value || typeof value !== 'object') return false;
  const rec = value as Record<string, unknown>;
  return (
    (rec.tier === 'PERSONAL' || rec.tier === 'CLOUD_PLUS' || rec.tier === 'CLINIC') &&
    typeof rec.token === 'string' &&
    rec.token.startsWith('GB1.') &&
    typeof rec.expiresAt === 'string'
  );
}

/**
 * Signs the entitlement payload using `env.ED25519_PRIVATE_KEY` via WebCrypto `crypto.subtle.sign`
 * and returns a formatted `GB1.<base64url_payload>.<base64url_signature>` license key.
 */
export async function signEntitlementToken(
  payload: { tier: LicenseTier; exp: number; email: string },
  privateKeyRaw: string
): Promise<string> {
  const encoder = new TextEncoder();
  const payloadBytes = encoder.encode(JSON.stringify(payload));
  const payloadB64Url = toBase64Url(payloadBytes);

  let pkcs8Bytes = fromBase64(privateKeyRaw);

  // If 64 bytes (expanded Ed25519 secret key = 32-byte seed + 32-byte public key)
  if (pkcs8Bytes.length === 64) {
    pkcs8Bytes = pkcs8Bytes.slice(0, 32);
  }

  if (pkcs8Bytes.length === 32) {
    // Wrap raw 32-byte Ed25519 seed in RFC 8410 PKCS#8 prefix
    const prefix = new Uint8Array([
      0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06,
      0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20
    ]);
    const wrapped = new Uint8Array(prefix.length + pkcs8Bytes.length);
    wrapped.set(prefix, 0);
    wrapped.set(pkcs8Bytes, prefix.length);
    pkcs8Bytes = wrapped;
  }

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    toArrayBuffer(pkcs8Bytes),
    { name: 'Ed25519' },
    false,
    ['sign']
  );

  const signedTranscript = encoder.encode(`GB1.${payloadB64Url}`);
  const signatureBuffer = await crypto.subtle.sign({ name: 'Ed25519' }, cryptoKey, signedTranscript);
  const signatureB64Url = toBase64Url(new Uint8Array(signatureBuffer));

  return `GB1.${payloadB64Url}.${signatureB64Url}`;
}

export default {
  async fetch(request: Request, env: Env, _ctx?: unknown): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return Response.json({ ok: true, service: 'ghostbrain-dodo-signer' });
    }

    if (url.pathname === '/claim') {
      const claimHeaders = buildClaimHeaders(request, env);

      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: claimHeaders });
      }

      if (request.method === 'GET') {
        try {
          const paymentId = (url.searchParams.get('payment_id') || '').trim();
          if (!PAYMENT_ID_PATTERN.test(paymentId)) {
            return jsonWithHeaders(
              { ok: false, error: 'Please provide a valid payment reference.' },
              400,
              claimHeaders
            );
          }

          if (!env.LICENSE_CLAIMS) {
            console.error('[dodo-signer] LICENSE_CLAIMS KV binding is not configured.');
            return jsonWithHeaders(
              { ok: false, error: 'License lookup is temporarily unavailable.' },
              503,
              claimHeaders
            );
          }

          const rawRecord = await env.LICENSE_CLAIMS.get(`${CLAIM_KEY_PREFIX}${paymentId}`);
          if (!rawRecord) {
            return jsonWithHeaders(
              {
                ok: false,
                pending: true,
                error: 'Your license key is still being prepared. Please wait a few seconds and try again.'
              },
              404,
              claimHeaders
            );
          }

          const parsed = JSON.parse(rawRecord);
          if (!isValidClaimRecord(parsed)) {
            console.error('[dodo-signer] Corrupt claim record encountered.');
            return jsonWithHeaders(
              { ok: false, error: 'Request could not be completed right now.' },
              500,
              claimHeaders
            );
          }

          return jsonWithHeaders(
            {
              ok: true,
              tier: parsed.tier,
              token: parsed.token,
              expiresAt: parsed.expiresAt
            },
            200,
            claimHeaders
          );
        } catch (error) {
          console.error('[dodo-signer] Claim lookup error:', error);
          return jsonWithHeaders(
            { ok: false, error: 'Request could not be completed right now.' },
            500,
            claimHeaders
          );
        }
      }

      return jsonWithHeaders({ ok: false, error: 'Method not allowed.' }, 405, claimHeaders);
    }

    if (
      request.method === 'POST' &&
      (url.pathname === '/webhook/dodo' || url.pathname === '/webhook' || url.pathname === '/')
    ) {
      try {
        if (!env.DODO_WEBHOOK_SECRET) {
          console.error('[dodo-signer] DODO_WEBHOOK_SECRET is not configured.');
          return Response.json(
            { ok: false, error: 'Webhook verification is not configured.' },
            { status: 503 }
          );
        }

        const privateKey = env.ED25519_PRIVATE_KEY;
        if (!privateKey) {
          console.error('[dodo-signer] ED25519_PRIVATE_KEY is not configured.');
          return Response.json(
            { ok: false, error: 'License signing is not configured.' },
            { status: 503 }
          );
        }

        const rawBody = await request.text();
        const verification = await verifyStandardWebhookSignature(
          rawBody,
          request.headers,
          env.DODO_WEBHOOK_SECRET
        );
        if (!verification.ok) {
          console.warn('[dodo-signer] Rejected webhook:', verification.reason);
          return Response.json(
            { ok: false, error: 'Unauthorized webhook signature.' },
            { status: 401 }
          );
        }

        let body: DodoWebhookEvent;
        try {
          body = JSON.parse(rawBody) as DodoWebhookEvent;
        } catch {
          return Response.json({ ok: false, error: 'Invalid JSON payload.' }, { status: 400 });
        }

        const eventType = body?.type || body?.event_type;
        if (eventType !== 'payment.succeeded' && eventType !== 'subscription.active') {
          return Response.json({ ok: true, received: true, ignored: true, eventType }, { status: 200 });
        }

        const paymentId = extractPaymentId(body);
        if (!PAYMENT_ID_PATTERN.test(paymentId)) {
          return Response.json(
            { ok: false, error: 'Missing payment identifier.' },
            { status: 400 }
          );
        }

        if (!env.LICENSE_CLAIMS) {
          console.error('[dodo-signer] LICENSE_CLAIMS KV binding is not configured.');
          return Response.json(
            { ok: false, error: 'License claim storage is not configured.' },
            { status: 503 }
          );
        }

        const claimKey = `${CLAIM_KEY_PREFIX}${paymentId}`;
        const existingRaw = await env.LICENSE_CLAIMS.get(claimKey);
        if (existingRaw) {
          try {
            const existing = JSON.parse(existingRaw);
            if (isValidClaimRecord(existing)) {
              return Response.json(
                {
                  ok: true,
                  eventType,
                  paymentId,
                  tier: existing.tier,
                  expiresAt: existing.expiresAt,
                  idempotent: true
                },
                { status: 200 }
              );
            }
          } catch {
            // Fall through to re-mint cleanly if stored record was corrupted
          }
        }

        const data = body?.data || {};
        let productId = '';
        let email = '';

        if (eventType === 'payment.succeeded') {
          productId = data.product_id || data.price_id || '';
          email = data.customer?.email || data.email || '';
        } else if (eventType === 'subscription.active') {
          productId =
            data.product_id ||
            data.subscription?.product_id ||
            data.price_id ||
            data.plan_id ||
            '';
          email =
            data.customer?.email ||
            data.subscription?.customer?.email ||
            data.email ||
            '';
        }

        if (!email) {
          email = 'licensed-user@ghostbrain.app';
        }

        const tier = mapProductToTier(productId, env);

        const oneYearMs = 365 * 24 * 60 * 60 * 1000;
        const rawExp =
          data.expires_at || data.current_period_end || data.subscription?.current_period_end;
        let exp = Date.now() + oneYearMs;
        if (typeof rawExp === 'number' && rawExp > 0) {
          exp = rawExp < 1e11 ? Math.round(rawExp * 1000) : Math.round(rawExp);
        } else if (typeof rawExp === 'string' && rawExp.trim()) {
          const parsedTime = Date.parse(rawExp);
          if (!Number.isNaN(parsedTime) && parsedTime > Date.now()) {
            exp = parsedTime;
          }
        }

        const token = await signEntitlementToken({ tier, exp, email }, privateKey);
        const record: StoredLicenseClaim = {
          tier,
          token,
          expiresAt: new Date(exp).toISOString(),
          exp,
          createdAt: new Date().toISOString()
        };

        await env.LICENSE_CLAIMS.put(claimKey, JSON.stringify(record), {
          expirationTtl: CLAIM_TTL_SECONDS
        });

        return Response.json(
          {
            ok: true,
            eventType,
            paymentId,
            tier: record.tier,
            expiresAt: record.expiresAt,
            idempotent: false
          },
          { status: 200 }
        );
      } catch (error) {
        console.error('[dodo-signer] Webhook error:', error);
        return Response.json(
          { ok: false, error: 'Request could not be completed right now.' },
          { status: 500 }
        );
      }
    }

    return Response.json({ ok: false, error: 'Not Found' }, { status: 404 });
  }
};
