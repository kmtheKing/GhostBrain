#!/usr/bin/env node
/**
 * GhostBrain Developer License Generator (`scripts/generate-dev-license.mjs`)
 * Generates an Ed25519 keypair + signed GB1.<base64url_payload>.<base64url_signature> token
 * for local testing of PERSONAL, CLOUD_PLUS, or CLINIC tiers without touching production keys.
 */
import crypto from 'node:crypto';

const rawArgs = process.argv.slice(2);
function getFlag(name, fallbackIdx, defaultVal) {
  const flagIdx = rawArgs.indexOf(`--${name}`);
  if (flagIdx !== -1 && rawArgs[flagIdx + 1]) return rawArgs[flagIdx + 1];
  const positional = rawArgs.filter((a, i) => !a.startsWith('--') && (i === 0 || !rawArgs[i - 1].startsWith('--')));
  return positional[fallbackIdx] || defaultVal;
}

const tier = String(getFlag('tier', 0, 'PRO_INDIVIDUAL')).toUpperCase();
const email = String(getFlag('email', 1, 'dev-tester@ghostbrain.local'));
const days = Number(getFlag('days', 2, 365)) || 365;

const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const publicSpkiB64 = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');

const nowSec = Math.floor(Date.now() / 1000);
const payload = {
  tier,
  email,
  iat: nowSec,
  exp: nowSec + days * 86400
};

const payloadB64Url = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
const sigB64Url = crypto.sign(null, Buffer.from(payloadB64Url, 'utf8'), privateKey).toString('base64url');
const token = `GB1.${payloadB64Url}.${sigB64Url}`;

console.log('=== GhostBrain Dev/Test License Generator ===');
console.log(`Tier:  ${tier}`);
console.log(`Email: ${email}`);
console.log(`Valid: ${days} days`);
console.log('\n1. Quick Dev Override (no key needed):');
console.log(`   $env:GHOSTBRAIN_DEV_LICENSE="1"; $env:GHOSTBRAIN_LICENSE_OVERRIDE="${tier}"`);
console.log('\n2. Ephemeral Ed25519 Public Key & Signed Token:');
console.log(`   $env:GHOSTBRAIN_LICENSE_PUBLIC_KEY="${publicSpkiB64}"`);
console.log(`   Token: ${token}`);

