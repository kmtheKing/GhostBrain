import { beforeAll, describe, expect, it } from 'vitest';
import worker, {
  CLAIM_KEY_PREFIX,
  CLAIM_TTL_SECONDS,
  computeStandardWebhookSignature,
  type Env,
  type LicenseClaimsKv,
} from './index.js';

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const normalized = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function createMockKv() {
  const store = new Map<string, { value: string; expirationTtl?: number }>();
  const kv: LicenseClaimsKv = {
    async get(key: string) {
      return store.get(key)?.value ?? null;
    },
    async put(key: string, value: string, options?: { expirationTtl?: number }) {
      store.set(key, { value, expirationTtl: options?.expirationTtl });
    },
  };
  return { kv, store };
}

async function signedWebhookRequest(
  rawBody: string,
  secret: string,
  opts?: { webhookId?: string; timestampSec?: number; signatureOverride?: string }
): Promise<Request> {
  const webhookId = opts?.webhookId ?? 'msg_test_123';
  const timestamp = String(opts?.timestampSec ?? Math.floor(Date.now() / 1000));
  const sig =
    opts?.signatureOverride ??
    `v1,${await computeStandardWebhookSignature(webhookId, timestamp, rawBody, secret)}`;

  return new Request('https://ghostbrain-dodo-signer.kamalmoayed.workers.dev/webhook/dodo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'webhook-id': webhookId,
      'webhook-timestamp': timestamp,
      'webhook-signature': sig,
    },
    body: rawBody,
  });
}

describe('ghostbrain-dodo-signer Standard Webhooks HMAC, KV, and /claim', () => {
  const webhookSecret = `whsec_${bytesToBase64(new Uint8Array(32).fill(7))}`;
  const wrongSecret = `whsec_${bytesToBase64(new Uint8Array(32).fill(9))}`;
  let privateKeyB64 = '';
  let publicKeySpki: ArrayBuffer;

  beforeAll(async () => {
    const keyPair = (await crypto.subtle.generateKey(
      { name: 'Ed25519' },
      true,
      ['sign', 'verify']
    )) as CryptoKeyPair;

    const pkcs8 = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
    privateKeyB64 = bytesToBase64(new Uint8Array(pkcs8));
    publicKeySpki = await crypto.subtle.exportKey('spki', keyPair.publicKey);
  });

  function makeEnv(kv?: LicenseClaimsKv): Env {
    return {
      DODO_WEBHOOK_SECRET: webhookSecret,
      ED25519_PRIVATE_KEY: privateKeyB64,
      LICENSE_CLAIMS: kv,
      PERSONAL_PRODUCT_IDS: 'prod_personal,pdt_personal',
      CLOUD_PLUS_PRODUCT_IDS: 'prod_cloud_plus,pdt_cloud_plus',
      CLINIC_PRODUCT_IDS: 'prod_clinic,pdt_clinic',
    };
  }

  it('rejects webhook requests with missing signature headers (401)', async () => {
    const { kv } = createMockKv();
    const req = new Request('https://ghostbrain-dodo-signer.kamalmoayed.workers.dev/webhook/dodo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'payment.succeeded', data: { payment_id: 'pay_1234' } }),
    });

    const res = await worker.fetch(req, makeEnv(kv));
    expect(res.status).toBe(401);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.ok).toBe(false);
    expect(json.details).toBeUndefined();
  });

  it('rejects tampered JSON payload signed for original body (401)', async () => {
    const { kv, store } = createMockKv();
    const originalBody = JSON.stringify({
      type: 'payment.succeeded',
      data: { payment_id: 'pay_orig_1', product_id: 'prod_personal', customer: { email: 'a@b.com' } },
    });
    const tamperedBody = JSON.stringify({
      type: 'payment.succeeded',
      data: { payment_id: 'pay_orig_1', product_id: 'prod_clinic', customer: { email: 'a@b.com' } },
    });
    const ts = Math.floor(Date.now() / 1000);
    const sig = await computeStandardWebhookSignature('msg_1', String(ts), originalBody, webhookSecret);
    const req = await signedWebhookRequest(tamperedBody, webhookSecret, {
      webhookId: 'msg_1',
      timestampSec: ts,
      signatureOverride: `v1,${sig}`,
    });

    const res = await worker.fetch(req, makeEnv(kv));
    expect(res.status).toBe(401);
    expect(store.size).toBe(0);
  });

  it('rejects webhook signed with wrong whsec_ secret (401)', async () => {
    const { kv } = createMockKv();
    const rawBody = JSON.stringify({
      type: 'payment.succeeded',
      data: { payment_id: 'pay_wrong_secret', product_id: 'prod_personal' },
    });
    const req = await signedWebhookRequest(rawBody, wrongSecret);

    const res = await worker.fetch(req, makeEnv(kv));
    expect(res.status).toBe(401);
  });

  it('rejects webhook with expired timestamp > 300s old (401)', async () => {
    const { kv } = createMockKv();
    const rawBody = JSON.stringify({
      type: 'payment.succeeded',
      data: { payment_id: 'pay_stale_ts', product_id: 'prod_personal' },
    });
    const staleTs = Math.floor(Date.now() / 1000) - 301;
    const req = await signedWebhookRequest(rawBody, webhookSecret, { timestampSec: staleTs });

    const res = await worker.fetch(req, makeEnv(kv));
    expect(res.status).toBe(401);
  });

  it('stores payment.succeeded idempotently in KV with 7-day TTL and serves valid Ed25519 GB1 token via /claim', async () => {
    const { kv, store } = createMockKv();
    const env = makeEnv(kv);
    const paymentId = 'pay_live_001';
    const rawBody = JSON.stringify({
      type: 'payment.succeeded',
      data: {
        payment_id: paymentId,
        product_id: 'prod_personal',
        customer: { email: 'buyer@studio.example' },
      },
    });

    const res1 = await worker.fetch(await signedWebhookRequest(rawBody, webhookSecret), env);
    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as Record<string, unknown>;
    expect(body1.ok).toBe(true);
    expect(body1.tier).toBe('PERSONAL');
    expect(body1.idempotent).toBe(false);

    const stored = store.get(`${CLAIM_KEY_PREFIX}${paymentId}`);
    expect(stored).toBeDefined();
    expect(stored?.expirationTtl).toBe(CLAIM_TTL_SECONDS);
    const firstToken = JSON.parse(stored!.value).token as string;

    // Duplicate delivery must be idempotent and keep the exact same token
    const res2 = await worker.fetch(await signedWebhookRequest(rawBody, webhookSecret), env);
    expect(res2.status).toBe(200);
    const body2 = (await res2.json()) as Record<string, unknown>;
    expect(body2.idempotent).toBe(true);
    const secondToken = JSON.parse(store.get(`${CLAIM_KEY_PREFIX}${paymentId}`)!.value).token as string;
    expect(secondToken).toBe(firstToken);

    // Fetch via GET /claim with CORS header
    const claimReq = new Request(
      `https://ghostbrain-dodo-signer.kamalmoayed.workers.dev/claim?payment_id=${paymentId}`,
      {
        method: 'GET',
        headers: { Origin: 'https://ghostbrain.kamalmoayed.workers.dev' },
      }
    );
    const claimRes = await worker.fetch(claimReq, env);
    expect(claimRes.status).toBe(200);
    expect(claimRes.headers.get('Access-Control-Allow-Origin')).toBe(
      'https://ghostbrain.kamalmoayed.workers.dev'
    );
    expect(claimRes.headers.get('Cache-Control')).toBe('no-store');

    const claimJson = (await claimRes.json()) as {
      ok: boolean;
      tier: string;
      token: string;
      expiresAt: string;
      email?: string;
    };
    expect(claimJson.ok).toBe(true);
    expect(claimJson.tier).toBe('PERSONAL');
    expect(claimJson.token).toBe(firstToken);
    expect(claimJson.email).toBeUndefined();

    // Verify GB1.<payload>.<signature> cryptographically with Ed25519 public key
    const parts = claimJson.token.split('.');
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe('GB1');

    const pubKey = await crypto.subtle.importKey(
      'spki',
      publicKeySpki,
      { name: 'Ed25519' },
      false,
      ['verify']
    );
    const transcript = new TextEncoder().encode(`GB1.${parts[1]}`);
    const signature = base64UrlToBytes(parts[2]);
    const isValid = await crypto.subtle.verify(
      { name: 'Ed25519' },
      pubKey,
      signature.buffer.slice(signature.byteOffset, signature.byteOffset + signature.byteLength) as ArrayBuffer,
      transcript
    );
    expect(isValid).toBe(true);

    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1]))) as {
      tier: string;
      exp: number;
      email: string;
    };
    expect(payload.tier).toBe('PERSONAL');
    expect(payload.email).toBe('buyer@studio.example');
    expect(payload.exp).toBeGreaterThan(Date.now());
  });

  it('maps subscription.active tiers and stores them in KV', async () => {
    const { kv, store } = createMockKv();
    const env = makeEnv(kv);

    for (const [subId, productId, expectedTier] of [
      ['sub_clinic_1', 'prod_clinic', 'CLINIC'],
      ['sub_cloud_1', 'prod_cloud_plus', 'CLOUD_PLUS'],
      ['sub_personal_1', 'prod_personal', 'PERSONAL'],
    ] as const) {
      const rawBody = JSON.stringify({
        type: 'subscription.active',
        data: {
          subscription_id: subId,
          subscription: { product_id: productId },
          customer: { email: 'team@clinic.example' },
        },
      });
      const res = await worker.fetch(await signedWebhookRequest(rawBody, webhookSecret), env);
      expect(res.status).toBe(200);
      const body = (await res.json()) as Record<string, unknown>;
      expect(body.tier).toBe(expectedTier);
      expect(store.has(`${CLAIM_KEY_PREFIX}${subId}`)).toBe(true);
    }
  });

  it('returns calm 404 pending JSON on unknown payment_id without leaking internals', async () => {
    const { kv } = createMockKv();
    const claimReq = new Request(
      'https://ghostbrain-dodo-signer.kamalmoayed.workers.dev/claim?payment_id=pay_missing_999',
      { method: 'GET' }
    );
    const res = await worker.fetch(claimReq, makeEnv(kv));
    expect(res.status).toBe(404);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.ok).toBe(false);
    expect(json.pending).toBe(true);
    expect(typeof json.error).toBe('string');
    expect(json.stack).toBeUndefined();
    expect(json.details).toBeUndefined();
  });
});
