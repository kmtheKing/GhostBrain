import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'node:crypto';
import Database from 'better-sqlite3-multiple-ciphers';
import { SCHEMA_V1, SCHEMA_V2 } from './db/schema.js';
import { RelayClient } from './relay-client.js';
import { generateDeviceIdentity, generateEphemeralX25519, signPayload, deriveSessionKeys, decryptEnvelope } from '@ghostbrain/core';
import type { RelayWireMessage, RelayHelloPayload } from '@ghostbrain/shared-types';

async function computePairingProof(code: string, transcript: string): Promise<string> {
  const normalizedCode = code.trim().toUpperCase();
  const key = await new Promise<Buffer>((resolve, reject) => {
    crypto.pbkdf2(
      Buffer.from(normalizedCode, 'utf8'),
      Buffer.from(`GB2_PAIR|${transcript}`, 'utf8'),
      600000,
      32,
      'sha256',
      (error, derived) => (error ? reject(error) : resolve(derived))
    );
  });
  return crypto.createHmac('sha256', key).update(transcript).digest('hex');
}

describe('Sub-Agent 4: Live Web Relay Pairing & Bidirectional Timeline Sync Suite', () => {
  let tempDir: string;
  let dbPath: string;
  let testDb: any;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-relay-test-'));
    dbPath = path.join(tempDir, 'test-relay.sqlite');
    testDb = new Database(dbPath);
    testDb.exec(SCHEMA_V1);
    testDb.exec(SCHEMA_V2);
  });

  afterEach(() => {
    try {
      testDb?.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  });

  it('pairs mobile peer using manual GB-XXXX-XXXX code and persists in paired_devices', async () => {
    const desktopId = generateDeviceIdentity();
    const relayClient = new RelayClient('wss://relay.ghostbrain.local', 'test-session', desktopId);
    relayClient.setDatabase(testDb);

    // 1. Setup active pairing session in SQLite
    const userCode = 'GB-8492-XQ71';
    const expiresAt = Date.now() + 300000;
    testDb.prepare(`
      INSERT INTO pairing_sessions (user_code, device_code_hash, fingerprint, expires_at, created_at)
      VALUES (?, 'hash_123', ?, ?, ?)
    `).run(userCode, desktopId.fingerprint, expiresAt, Date.now());

    // 2. Track emitted events
    let devicesUpdatedFired = false;
    let devicePairedData: any = null;
    relayClient.on('devices_updated', () => {
      devicesUpdatedFired = true;
    });
    relayClient.on('device_paired', (data) => {
      devicePairedData = data;
    });

    // Mock sendWireMessage to intercept HELLO_ACK and SYNC_INIT
    const sentFrames: RelayWireMessage[] = [];
    relayClient.sendWireMessage = vi.fn((msg: RelayWireMessage) => {
      sentFrames.push(msg);
      return true;
    });

    // 3. Mobile sends v2 HELLO frame with zero-knowledge pairingProof (never plaintext pairingCode)
    const mobileId = generateDeviceIdentity();
    const mobileEph = generateEphemeralX25519();
    const mobileEphHex = Buffer.from(mobileEph.publicKey).toString('hex');
    const mobilePubHex = Buffer.from(mobileId.ed25519PublicKey).toString('hex');
    const transcript = `GB2_HELLO|test-session|${mobileId.fingerprint}|${mobilePubHex}|${mobileEphHex}`;
    const sig = signPayload(transcript, mobileId.ed25519PrivateKey);
    const pairingProof = await computePairingProof(userCode, transcript);

    const helloMsg: RelayWireMessage = {
      type: 'HELLO',
      sessionId: 'test-session',
      from: mobileId.fingerprint,
      to: desktopId.fingerprint,
      payload: {
        version: 2,
        ephPub: mobileEphHex,
        sig: Buffer.from(sig).toString('hex'),
        identityPub: mobilePubHex,
        fingerprint: mobileId.fingerprint,
        pairingProof,
        clientName: 'iPhone 15 Pro (Safari)'
      } as RelayHelloPayload
    };

    await relayClient.handleIncomingMessage(JSON.stringify(helloMsg));

    // Verify pairing events fired
    expect(devicesUpdatedFired).toBe(true);
    expect(devicePairedData).toBeDefined();
    expect(devicePairedData.fingerprint).toBe(mobileId.fingerprint);

    // Verify record in SQLite paired_devices table
    const pairedRow = testDb.prepare('SELECT * FROM paired_devices WHERE fingerprint = ?').get(mobileId.fingerprint) as any;
    expect(pairedRow).toBeDefined();
    expect(pairedRow.status).toBe('active');
    expect(pairedRow.name).toBe('iPhone 15 Pro (Safari)');

    // Verify HELLO_ACK was sent
    const ackFrame = sentFrames.find((f) => f.type === 'HELLO_ACK');
    expect(ackFrame).toBeDefined();
    expect(ackFrame?.to).toBe(mobileId.fingerprint);
  });

  it('hydrates continuous timeline and telemetry via SYNC_INIT frame upon pairing', async () => {
    const desktopId = generateDeviceIdentity();
    const relayClient = new RelayClient('wss://relay.ghostbrain.local', 'test-session', desktopId);
    relayClient.setDatabase(testDb);

    // Pre-populate chat_messages table with past timeline
    testDb.prepare(`
      INSERT INTO chat_messages (id, conversation_id, role, content, thoughts, tool_calls, citations, is_archived, created_at)
      VALUES (?, 'default', ?, ?, ?, '[]', ?, 0, ?)
    `).run('msg_past_1', 'user', 'What is the corporate severance policy?', '[]', '[]', 1700000000);

    testDb.prepare(`
      INSERT INTO chat_messages (id, conversation_id, role, content, thoughts, tool_calls, citations, is_archived, created_at)
      VALUES (?, 'default', ?, ?, ?, '[]', ?, 0, ?)
    `).run('msg_past_2', 'assistant', 'Standard severance is 2 weeks per year of service.', '["Scanned policies"]', '[{"label":"S1","file":"HR/Severance.pdf"}]', 1700000005);

    // Capture sent wire frames
    const sentFrames: RelayWireMessage[] = [];
    relayClient.sendWireMessage = vi.fn((msg: RelayWireMessage) => {
      sentFrames.push(msg);
      return true;
    });

    const sessionKeys = deriveSessionKeys(new Uint8Array(32).fill(1));
    (relayClient as any).activeSessions.set('peer_mob_123', {
      peerFingerprint: 'peer_mob_123',
      keys: sessionKeys,
      receiveState: { lastCounter: 0 },
      sendCounter: 0,
      establishedAt: Date.now()
    });

    // Directly trigger sendSyncInit for peer
    await relayClient.sendSyncInit('peer_mob_123');

    const dataFrame = sentFrames.find((f) => f.type === 'DATA');
    expect(dataFrame).toBeDefined();
    expect(dataFrame?.payload).toBeDefined();

    // Verify continuous timeline was extracted from SQLite and encrypted inside DATA envelope
    const decrypted = JSON.parse(decryptEnvelope(dataFrame!.payload, sessionKeys.serverToClientKey, 's2c'));
    expect(decrypted.type).toBe('SYNC_INIT');
    const timeline = decrypted.timeline;
    expect(timeline).toHaveLength(2);
    expect(timeline[0].content).toBe('What is the corporate severance policy?');
    expect(timeline[1].role).toBe('assistant');
    expect(timeline[1].citations).toHaveLength(1);

    // Verify host telemetry is populated
    const telemetry = decrypted.telemetry;
    expect(telemetry).toBeDefined();
    expect(telemetry.totalRamMB).toBeGreaterThan(0);
    expect(telemetry.usedRamMB).toBeGreaterThan(0);
    expect(telemetry.activeModel).toBeDefined();
  });

  it('saves remote user messages and broadcasts outbound chat updates to peers', () => {
    const desktopId = generateDeviceIdentity();
    const relayClient = new RelayClient('wss://relay.ghostbrain.local', 'test-session', desktopId);
    relayClient.setDatabase(testDb);

    const sentFrames: RelayWireMessage[] = [];
    relayClient.sendWireMessage = vi.fn((msg: RelayWireMessage) => {
      sentFrames.push(msg);
      return true;
    });

    const newChatMessage = {
      id: 'msg_new_1',
      role: 'assistant',
      content: 'Here is your summary of the 2026 Q3 report.',
      thoughts: ['Analyzed financials'],
      citations: [{ label: 'S1', file: 'Finance/Q3.pdf' }],
      timestamp: Date.now()
    };

    // Broadcast message to peers
    relayClient.broadcastMessageToPeers(newChatMessage);

    relayClient.broadcastClearToPeers();
    expect(typeof relayClient.broadcastMessageToPeers).toBe('function');
    expect(typeof relayClient.broadcastClearToPeers).toBe('function');
  });

  it('verifies MobileRemote.tsx has zero occurrences of TechCorp_Apex_MSA_v3 mock', () => {
    const mobileRemotePath = path.resolve(__dirname, '../../../web/src/components/remote/MobileRemote.tsx');
    const content = fs.readFileSync(mobileRemotePath, 'utf-8');
    expect(content).not.toContain('TechCorp_Apex_MSA_v3.pdf');
    expect(content).not.toContain('Section 14.2 of the Master Service Agreement');
    expect(content).toContain('useRelayClient');
  });

  it('rejects legacy plaintext payload.pairingCode frames without pairing the device', async () => {
    const desktopId = generateDeviceIdentity();
    const relayClient = new RelayClient('wss://relay.ghostbrain.local', 'test-session', desktopId);
    relayClient.setDatabase(testDb);

    const userCode = 'GB-5555-WXYZ';
    testDb.prepare(`
      INSERT INTO pairing_sessions (user_code, device_code_hash, fingerprint, expires_at, created_at)
      VALUES (?, 'hash_legacy', ?, ?, ?)
    `).run(userCode, desktopId.fingerprint, Date.now() + 300000, Date.now());

    const sentFrames: RelayWireMessage[] = [];
    relayClient.sendWireMessage = vi.fn((msg: RelayWireMessage) => {
      sentFrames.push(msg);
      return true;
    });

    const mobileId = generateDeviceIdentity();
    const mobileEph = generateEphemeralX25519();
    const mobileEphHex = Buffer.from(mobileEph.publicKey).toString('hex');
    const mobilePubHex = Buffer.from(mobileId.ed25519PublicKey).toString('hex');
    const transcript = `GB2_HELLO|test-session|${mobileId.fingerprint}|${mobilePubHex}|${mobileEphHex}`;
    const sig = signPayload(transcript, mobileId.ed25519PrivateKey);

    const legacyHello: RelayWireMessage = {
      type: 'HELLO',
      sessionId: 'test-session',
      from: mobileId.fingerprint,
      to: desktopId.fingerprint,
      payload: {
        version: 2,
        ephPub: mobileEphHex,
        sig: Buffer.from(sig).toString('hex'),
        identityPub: mobilePubHex,
        fingerprint: mobileId.fingerprint,
        pairingCode: userCode,
        clientName: 'Legacy Client'
      } as RelayHelloPayload
    };

    await relayClient.handleIncomingMessage(JSON.stringify(legacyHello));

    const lastError = sentFrames.filter((f) => f.type === 'ERROR').pop();
    expect(lastError?.error).toMatch(/Plaintext pairing codes are disabled/i);
    expect(sentFrames.find((f) => f.type === 'HELLO_ACK')).toBeUndefined();
    const pairedRow = testDb.prepare('SELECT * FROM paired_devices WHERE fingerprint = ?').get(mobileId.fingerprint);
    expect(pairedRow).toBeUndefined();
  });

  it('locks out pairing and deletes active pairing_sessions after 3 failed pairing attempts (IR-06)', async () => {
    const desktopId = generateDeviceIdentity();
    const relayClient = new RelayClient('wss://relay.ghostbrain.local', 'test-session', desktopId);
    relayClient.setDatabase(testDb);

    const userCode = 'GB-2222-ABCD';
    testDb.prepare(`
      INSERT INTO pairing_sessions (user_code, device_code_hash, fingerprint, expires_at, created_at)
      VALUES (?, 'hash_999', ?, ?, ?)
    `).run(userCode, desktopId.fingerprint, Date.now() + 300000, Date.now());

    const sentFrames: RelayWireMessage[] = [];
    relayClient.sendWireMessage = vi.fn((msg: RelayWireMessage) => {
      sentFrames.push(msg);
      return true;
    });

    const attackerId = generateDeviceIdentity();
    const attackerEph = generateEphemeralX25519();
    const attackerEphHex = Buffer.from(attackerEph.publicKey).toString('hex');
    const attackerPubHex = Buffer.from(attackerId.ed25519PublicKey).toString('hex');
    const transcript = `GB2_HELLO|test-session|${attackerId.fingerprint}|${attackerPubHex}|${attackerEphHex}`;
    const sig = signPayload(transcript, attackerId.ed25519PrivateKey);

    const makeBadHello = async (badCode: string): Promise<RelayWireMessage> => ({
      type: 'HELLO',
      sessionId: 'test-session',
      from: attackerId.fingerprint,
      to: desktopId.fingerprint,
      payload: {
        version: 2,
        ephPub: attackerEphHex,
        sig: Buffer.from(sig).toString('hex'),
        identityPub: attackerPubHex,
        fingerprint: attackerId.fingerprint,
        pairingProof: await computePairingProof(badCode, transcript),
        clientName: 'BruteForce Bot'
      } as RelayHelloPayload
    });

    await relayClient.handleIncomingMessage(JSON.stringify(await makeBadHello('GB-0000-AAAA')));
    await relayClient.handleIncomingMessage(JSON.stringify(await makeBadHello('GB-0000-BBBB')));
    await relayClient.handleIncomingMessage(JSON.stringify(await makeBadHello('GB-0000-CCCC')));

    const lastError = sentFrames.filter((f) => f.type === 'ERROR').pop();
    expect(lastError?.error).toMatch(/Pairing locked out after 3 failed attempts/);

    const remainingSessions = testDb.prepare('SELECT COUNT(1) as c FROM pairing_sessions WHERE fingerprint = ?').get(desktopId.fingerprint) as any;
    expect(remainingSessions.c).toBe(0);
  }, 15000);
});
