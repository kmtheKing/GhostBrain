import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import worker, { computeStandardWebhookSignature, type Env, type LicenseClaimsKv } from './index.js';

function createMemoryKv(): LicenseClaimsKv {
  const store = new Map<string, string>();
  return {
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async put(key: string, value: string) {
      store.set(key, value);
    }
  };
}

function createTestEnv(overrides?: Partial<Env>) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const privatePkcs8B64 = privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64');
  const webhookSecret = `whsec_${crypto.randomBytes(32).toString('base64')}`;
  const kv = createMemoryKv();

  const env: Env = {
    DODO_WEBHOOK_SECRET: webhookSecret,
    ED25519_PRIVATE_KEY: privatePkcs8B64,
    LICENSE_CLAIMS: kv,
    PERSONAL_PRODUCT_IDS: 'pdt_0NuY0NDGvDtId4Pet8V1F,prod_personal,pdt_personal,ghostbrain_personal',
    CLOUD_PLUS_PRODUCT_IDS: 'pdt_0NuY0MECWreWTFhtwLQLz,prod_cloud_plus,pdt_cloud_plus,ghostbrain_cloud_plus',
    CLINIC_PRODUCT_IDS: 'prod_clinic,pdt_clinic,ghostbrain_clinic',
    ...overrides
  };

  return { env, publicKey, webhookSecret };
}

function verifyDesktopGb1Token(token: string, publicKey: crypto.KeyObject) {
  const parts = token.split('.');
  expect(parts).toHaveLength(3);
  expect(parts[0]).toBe('GB1');
  const [, payloadB64Url, sigB64Url] = parts;
  const sig = Buffer.from(sigB64Url, 'base64url');
  expect(sig.length).toBe(64);
  const ok = crypto.verify(null, Buffer.from(`GB1.${payloadB64Url}`, 'utf-8'), publicKey, sig);
  expect(ok).toBe(true);
  return JSON.parse(Buffer.from(payloadB64Url, 'base64url').toString('utf-8')) as {
    tier: string;
    exp: number;
    email: string;
  };
}

async function signedWebhookRequest(bodyObj: unknown, secret: string, id = `msg_${crypto.randomUUID()}`) {
  const rawBody = JSON.stringify(bodyObj);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const sig = await computeStandardWebhookSignature(id, timestamp, rawBody, secret);
  return new Request('https://ghostbrain-dodo-signer.kamalmoayed.workers.dev/webhook/dodo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'webhook-id': id,
      'webhook-timestamp': timestamp,
      'webhook-signature': `v1,${sig}`
    },
    body: rawBody
  });
}

describe('ghostbrain-dodo-signer real Dodo product IDs & webhook verification', () => {
  it('mints & claims PERSONAL GB1 token for payment.succeeded with data.product_id', async () => {
    const { env, publicKey, webhookSecret } = createTestEnv();
    const paymentId = 'pay_personal_direct_01';

    const webhookRes = await worker.fetch(
      await signedWebhookRequest(
        {
          type: 'payment.succeeded',
          data: {
            payment_id: paymentId,
            product_id: 'pdt_0NuY0NDGvDtId4Pet8V1F',
            customer: { email: 'buyer1@example.com' }
          }
        },
        webhookSecret
      ),
      env
    );
    expect(webhookRes.status).toBe(200);
    const webhookBody = (await webhookRes.json()) as any;
    expect(webhookBody.ok).toBe(true);
    expect(webhookBody.tier).toBe('PERSONAL');

    const claimRes = await worker.fetch(
      new Request(`https://ghostbrain-dodo-signer.kamalmoayed.workers.dev/claim?payment_id=${paymentId}`),
      env
    );
    expect(claimRes.status).toBe(200);
    const claim = (await claimRes.json()) as any;
    expect(claim.ok).toBe(true);
    expect(claim.tier).toBe('PERSONAL');
    expect(claim.token.startsWith('GB1.')).toBe(true);

    const payload = verifyDesktopGb1Token(claim.token, publicKey);
    expect(payload.tier).toBe('PERSONAL');
    expect(payload.email).toBe('buyer1@example.com');
    expect(payload.exp).toBeGreaterThan(Date.now());
  });

  it('mints & claims PERSONAL GB1 token for payment.succeeded with data.product_cart[0].product_id', async () => {
    const { env, publicKey, webhookSecret } = createTestEnv();
    const paymentId = 'pay_personal_cart_02';

    const webhookRes = await worker.fetch(
      await signedWebhookRequest(
        {
          type: 'payment.succeeded',
          data: {
            payment_id: paymentId,
            product_cart: [{ product_id: 'pdt_0NuY0NDGvDtId4Pet8V1F', quantity: 1 }],
            customer: { email: 'cartbuyer@example.com' }
          }
        },
        webhookSecret
      ),
      env
    );
    expect(webhookRes.status).toBe(200);

    const claimRes = await worker.fetch(
      new Request(`https://ghostbrain-dodo-signer.kamalmoayed.workers.dev/claim?payment_id=${paymentId}`),
      env
    );
    expect(claimRes.status).toBe(200);
    const claim = (await claimRes.json()) as any;
    expect(claim.ok).toBe(true);
    expect(claim.tier).toBe('PERSONAL');

    const payload = verifyDesktopGb1Token(claim.token, publicKey);
    expect(payload.tier).toBe('PERSONAL');
    expect(payload.email).toBe('cartbuyer@example.com');
  });

  it('mints & claims CLOUD_PLUS GB1 token for subscription.active and product_cart checkout', async () => {
    const { env, publicKey, webhookSecret } = createTestEnv();
    const subPaymentId = 'sub_cloud_plus_01';

    const webhookRes = await worker.fetch(
      await signedWebhookRequest(
        {
          type: 'subscription.active',
          data: {
            subscription_id: subPaymentId,
            product_id: 'pdt_0NuY0MECWreWTFhtwLQLz',
            customer: { email: 'cloud@example.com' }
          }
        },
        webhookSecret
      ),
      env
    );
    expect(webhookRes.status).toBe(200);

    const claimRes = await worker.fetch(
      new Request(`https://ghostbrain-dodo-signer.kamalmoayed.workers.dev/claim?payment_id=${subPaymentId}`),
      env
    );
    expect(claimRes.status).toBe(200);
    const claim = (await claimRes.json()) as any;
    expect(claim.ok).toBe(true);
    expect(claim.tier).toBe('CLOUD_PLUS');
    expect(claim.token.startsWith('GB1.')).toBe(true);

    const payload = verifyDesktopGb1Token(claim.token, publicKey);
    expect(payload.tier).toBe('CLOUD_PLUS');
    expect(payload.email).toBe('cloud@example.com');

    // Also verify product_cart fallback maps Cloud+ correctly on payment.succeeded
    const cartId = 'pay_cloud_plus_cart_02';
    const cartRes = await worker.fetch(
      await signedWebhookRequest(
        {
          type: 'payment.succeeded',
          data: {
            payment_id: cartId,
            product_cart: [{ product_id: 'pdt_0NuY0MECWreWTFhtwLQLz', quantity: 1 }],
            customer: { email: 'cloudcart@example.com' }
          }
        },
        webhookSecret
      ),
      env
    );
    expect(cartRes.status).toBe(200);
    const cartClaim = (await (
      await worker.fetch(
        new Request(`https://ghostbrain-dodo-signer.kamalmoayed.workers.dev/claim?payment_id=${cartId}`),
        env
      )
    ).json()) as any;
    expect(cartClaim.tier).toBe('CLOUD_PLUS');
    verifyDesktopGb1Token(cartClaim.token, publicKey);
  });

  it('rejects tampered HMAC signature with 401 Unauthorized', async () => {
    const { env, webhookSecret } = createTestEnv();
    const req = await signedWebhookRequest(
      {
        type: 'payment.succeeded',
        data: {
          payment_id: 'pay_tampered_01',
          product_id: 'pdt_0NuY0NDGvDtId4Pet8V1F',
          customer: { email: 'attacker@example.com' }
        }
      },
      webhookSecret
    );
    const headers = new Headers(req.headers);
    headers.set('webhook-signature', `v1,${Buffer.from(crypto.randomBytes(32)).toString('base64')}`);

    const tamperedReq = new Request(req.url, {
      method: 'POST',
      headers,
      body: await req.text()
    });
    const res = await worker.fetch(tamperedReq, env);
    expect(res.status).toBe(401);
  });
});
