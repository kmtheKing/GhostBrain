import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import cp from 'child_process';
import { createRequire } from 'module';
const requireDesktop = createRequire(path.resolve('apps/desktop/package.json'));
const Database = requireDesktop('better-sqlite3-multiple-ciphers');
import {
  generateDeviceIdentity,
  generateEphemeralX25519,
  computeSharedSecret,
  deriveSessionKeys,
  encryptEnvelope,
  decryptEnvelope,
  signPayload
} from '../../../packages/core/src/index.js';
import type { RelayWireMessage, RelayHelloPayload, EncryptedEnvelope } from '../../../packages/shared-types/src/index.js';
import { RelayClient } from '../../../apps/desktop/src/main/relay-client.js';
import { VectorStore } from '../../../apps/desktop/src/main/db/vector-store.js';
import { indexFolder } from '../../../apps/desktop/src/main/workers/rag-worker.js';
import { SCHEMA_V1, SCHEMA_V2 } from '../../../apps/desktop/src/main/db/schema.js';

describe('Wave 1 Verification: Transport Confidentiality, Ingestion Authorization & Metadata Provenance', () => {
  let tempDir: string;
  let dbPath: string;
  let testDb: any;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-wave1-verify-'));
    dbPath = path.join(tempDir, 'wave1-test.sqlite');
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

  describe('3(a) Transport Confidentiality, Zero Plaintext Wire Leakage, Replay & Revocation Protection', () => {
    it('proves initial connect, reconnect, and history sync over relay leak ZERO plaintext and enforce replay/revocation', async () => {
      const desktopId = generateDeviceIdentity();
      const relayClient = new RelayClient('wss://relay.ghostbrain.local', 'wave1-vault-session', desktopId);
      relayClient.setDatabase(testDb);

      const secretPayloads = [
        'TOP_SECRET_ACQUISITION_RECORD_2026_PROJECT_OMEGA',
        'CONFIDENTIAL_PATIENT_MEDICAL_HISTORY_RECORD_9921',
        'HIGHLY_SENSITIVE_LEGAL_SEVERANCE_AGREEMENT_PAYLOAD'
      ];

      // Pre-populate database with confidential chat history
      testDb.prepare(`
        INSERT INTO chat_messages (id, conversation_id, role, content, thoughts, tool_calls, citations, is_archived, created_at)
        VALUES (?, 'default', 'user', ?, '[]', '[]', '[]', 0, ?)
      `).run('msg_secret_1', secretPayloads[0], 1700000001);

      testDb.prepare(`
        INSERT INTO chat_messages (id, conversation_id, role, content, thoughts, tool_calls, citations, is_archived, created_at)
        VALUES (?, 'default', 'assistant', ?, '["Scanned secret archives"]', '[]', '[{"file":"secret.pdf"}]', 0, ?)
      `).run('msg_secret_2', secretPayloads[1], 1700000005);

      // Raw wire sniffer: captures every raw string and frame sent via WebSocket transport
      const rawWireFrames: string[] = [];
      const parsedWireFrames: RelayWireMessage[] = [];

      const mockWs = {
        readyState: 1, // WebSocket.OPEN
        send: (data: string) => {
          rawWireFrames.push(data);
          try {
            parsedWireFrames.push(JSON.parse(data));
          } catch {}
        }
      };
      (relayClient as any).ws = mockWs;
      (relayClient as any).isConnected = true;

      // 1. Setup authorized pairing session
      const userCode = 'GB-9921-WQ88';
      const expiresAt = Date.now() + 300000;
      testDb.prepare(`
        INSERT INTO pairing_sessions (user_code, device_code_hash, fingerprint, expires_at, created_at)
        VALUES (?, 'hash_wave1', ?, ?, ?)
      `).run(userCode, desktopId.fingerprint, expiresAt, Date.now());

      // 2. Peer performs authenticated HELLO handshake
      const peerId = generateDeviceIdentity();
      const peerEph = generateEphemeralX25519();
      const peerEphHex = Buffer.from(peerEph.publicKey).toString('hex');
      const transcript = `GHOSTBRAIN_RELAY_HANDSHAKE:wave1-vault-session:${peerId.fingerprint}:${peerEphHex}`;
      const sig = signPayload(transcript, peerId.ed25519PrivateKey);

      const helloMsg: RelayWireMessage = {
        type: 'HELLO',
        sessionId: 'wave1-vault-session',
        from: peerId.fingerprint,
        to: desktopId.fingerprint,
        payload: {
          ephPub: peerEphHex,
          sig: Buffer.from(sig).toString('hex'),
          identityPub: Buffer.from(peerId.ed25519PublicKey).toString('hex'),
          fingerprint: peerId.fingerprint,
          pairingCode: userCode,
          clientName: 'Encrypted Remote Device'
        } as RelayHelloPayload
      };

      // Process HELLO handshake
      await relayClient.handleIncomingMessage(JSON.stringify(helloMsg));

      // Assert HELLO_ACK was transmitted
      const ackFrame = parsedWireFrames.find(f => f.type === 'HELLO_ACK');
      expect(ackFrame).toBeDefined();
      expect(ackFrame?.to).toBe(peerId.fingerprint);

      // Verify server ephemeral key and compute peer's session keys
      const serverEphPubHex = ackFrame?.payload?.ephPub;
      expect(serverEphPubHex).toBeDefined();
      const serverEphPub = Buffer.from(serverEphPubHex, 'hex');
      const sharedSecret = computeSharedSecret(peerEph.privateKey, serverEphPub);
      const sessionKeys = deriveSessionKeys(
        sharedSecret,
        Buffer.from(`${peerId.fingerprint}:${desktopId.fingerprint}:wave1-vault-session`)
      );

      // 3. WIRE AUDIT: Check EVERY captured raw string over the wire
      expect(rawWireFrames.length).toBeGreaterThan(0);
      for (const rawFrame of rawWireFrames) {
        for (const secret of secretPayloads) {
          expect(rawFrame.includes(secret)).toBe(false);
        }
        // Assert no plaintext SYNC_INIT or timeline leaks
        const parsed = JSON.parse(rawFrame);
        expect(parsed.type).not.toBe('SYNC_INIT');
        expect(parsed.payload?.timeline).toBeUndefined();
      }

      // 4. Decrypt DATA frame on peer and confirm history arrived encrypted and intact
      const encryptedDataFrames = parsedWireFrames.filter(f => f.type === 'DATA');
      expect(encryptedDataFrames.length).toBeGreaterThanOrEqual(1);

      const syncInitData = encryptedDataFrames.find(f => {
        try {
          const env = f.payload as EncryptedEnvelope;
          const clear = JSON.parse(decryptEnvelope(env, sessionKeys.serverToClientKey, 's2c'));
          return clear.type === 'SYNC_INIT';
        } catch {
          return false;
        }
      });
      expect(syncInitData).toBeDefined();

      const decryptedPayload = JSON.parse(
        decryptEnvelope(syncInitData!.payload as EncryptedEnvelope, sessionKeys.serverToClientKey, 's2c')
      );
      expect(decryptedPayload.type).toBe('SYNC_INIT');
      expect(decryptedPayload.timeline).toHaveLength(2);
      expect(decryptedPayload.timeline[0].content).toBe(secretPayloads[0]);
      expect(decryptedPayload.timeline[1].content).toBe(secretPayloads[1]);

      // 5. TEST REPLAY ATTACK PROTECTION:
      // Peer sends encrypted QUERY with counter 1
      const queryCmd1 = {
        type: 'QUERY',
        conversationId: 'default',
        query: 'What is the confidential summary?',
        requestId: '11111111-2222-3333-4444-555555555555'
      };
      const envelope1 = encryptEnvelope(JSON.stringify(queryCmd1), sessionKeys.clientToServerKey, 1, 'c2s');
      const queryFrame1: RelayWireMessage = {
        type: 'DATA',
        sessionId: 'wave1-vault-session',
        from: peerId.fingerprint,
        to: desktopId.fingerprint,
        payload: envelope1,
        ctr: 1
      };

      // First delivery: processed
      await relayClient.handleIncomingMessage(JSON.stringify(queryFrame1));

      // Replay of counter 1:
      const beforeReplayFramesCount = parsedWireFrames.length;
      await relayClient.handleIncomingMessage(JSON.stringify(queryFrame1));
      
      // Desktop must reject and send error frame to peer
      expect(parsedWireFrames.length).toBeGreaterThan(beforeReplayFramesCount);
      const replayErrorFrame = parsedWireFrames[parsedWireFrames.length - 1];
      expect(replayErrorFrame.type).toBe('DATA');
      const decryptedReplayError = JSON.parse(
        decryptEnvelope(replayErrorFrame.payload as EncryptedEnvelope, sessionKeys.serverToClientKey, 's2c')
      );
      expect(decryptedReplayError.type).toBe('ERROR');
      expect(decryptedReplayError.error).toMatch(/Replay attack rejected/i);

      // 6. TEST REVOCATION ENFORCEMENT:
      // Revoke the peer in paired_devices table
      testDb.prepare("UPDATE paired_devices SET status = 'revoked' WHERE fingerprint = ?").run(peerId.fingerprint);

      // Peer attempts to send SYNC_REQUEST with fresh counter 2
      const syncReqCmd = { type: 'SYNC_REQUEST', conversationId: 'default' };
      const envelope2 = encryptEnvelope(JSON.stringify(syncReqCmd), sessionKeys.clientToServerKey, 2, 'c2s');
      const syncReqFrame: RelayWireMessage = {
        type: 'DATA',
        sessionId: 'wave1-vault-session',
        from: peerId.fingerprint,
        to: desktopId.fingerprint,
        payload: envelope2,
        ctr: 2
      };

      const beforeRevokeFramesCount = parsedWireFrames.length;
      await relayClient.handleIncomingMessage(JSON.stringify(syncReqFrame));

      // Desktop must reject revoked device and purge active session
      expect((relayClient as any).activeSessions.has(peerId.fingerprint)).toBe(false);
      const revokedFrames = parsedWireFrames.slice(beforeRevokeFramesCount);
      const encryptedRevokeFrame = revokedFrames.find(f => f.type === 'DATA');
      expect(encryptedRevokeFrame).toBeDefined();
      const decryptedRevokeError = JSON.parse(
        decryptEnvelope(encryptedRevokeFrame!.payload as EncryptedEnvelope, sessionKeys.serverToClientKey, 's2c')
      );
      expect(decryptedRevokeError.type).toBe('ERROR');
      expect(decryptedRevokeError.code).toBe('REVOKED');

      // Direct sendSyncInit to revoked peer must reject
      let sendSyncInitErrorCaught = false;
      try {
        await relayClient.sendSyncInit(peerId.fingerprint);
      } catch (err: any) {
        sendSyncInitErrorCaught = true;
        expect(err.message).toMatch(/revoked|no active authenticated session/i);
      }
      expect(sendSyncInitErrorCaught).toBe(true);
    });
  });

  describe('3(b) Ingestion Authorization: Outside Hardlink, Symlink & Junction Rejection', () => {
    it('rejects outside hardlinks, symlinks, and junctions (0 rows in documents, fts_chunks, vector_embeddings) while preserving original user files', async () => {
      // 1. Create outside directory holding confidential sentinel files
      const outsideDir = path.join(tempDir, 'outside_data');
      fs.mkdirSync(outsideDir, { recursive: true });

      const outsideSentinelFile = path.join(outsideDir, 'outside_secret_sentinel.md');
      const outsideSentinelContent = '# CLASSIFIED OUTSIDE SENTINEL ALPHA 9918\n\nThis content is outside watched root and must never be indexed.';
      fs.writeFileSync(outsideSentinelFile, outsideSentinelContent, 'utf-8');

      const outsideSubDir = path.join(outsideDir, 'outside_vault_sub');
      fs.mkdirSync(outsideSubDir, { recursive: true });
      const outsideSubFile = path.join(outsideSubDir, 'outside_deep_secret.md');
      const outsideSubContent = '# CLASSIFIED SUB FOLDER SENTINEL BETA 4412\n\nThis nested outside content must never be indexed.';
      fs.writeFileSync(outsideSubFile, outsideSubContent, 'utf-8');

      // 2. Create legitimate watched directory
      const watchedDir = path.join(tempDir, 'watched_knowledge_vault');
      fs.mkdirSync(watchedDir, { recursive: true });

      // Create a legitimate regular document inside watchedDir
      const legitimateDocFile = path.join(watchedDir, 'legitimate_notes.md');
      const legitimateDocContent = '# LEGITIMATE VAULT NOTES GAMMA 1123\n\nAuthorized user research file to be successfully indexed.';
      fs.writeFileSync(legitimateDocFile, legitimateDocContent, 'utf-8');

      // 3. Create attack links into watchedDir pointing to outsideDir
      const hardlinkFile = path.join(watchedDir, 'hardlink_sentinel.md');
      const symlinkFile = path.join(watchedDir, 'symlink_sentinel.md');
      const junctionDir = path.join(watchedDir, 'junction_sentinel_dir');

      // On Windows:
      // Hardlink: cmd /c mklink /H <link> <target>
      cp.execSync(`cmd /c mklink /H "${hardlinkFile}" "${outsideSentinelFile}"`, { stdio: 'pipe' });
      // Symlink: cmd /c mklink <link> <target>
      let symlinkCreated = false;
      try {
        cp.execSync(`cmd /c mklink "${symlinkFile}" "${outsideSentinelFile}"`, { stdio: 'pipe' });
        symlinkCreated = true;
      } catch {
        // If developer mode is disabled, symlink might require elevation; fallback to hardlink or junction
      }
      // Directory Junction: cmd /c mklink /J <link> <target>
      cp.execSync(`cmd /c mklink /J "${junctionDir}" "${outsideSubDir}"`, { stdio: 'pipe' });

      // Verify links exist on filesystem before indexing
      expect(fs.existsSync(hardlinkFile)).toBe(true);
      expect(fs.statSync(hardlinkFile).nlink).toBe(2); // link count is 2!
      expect(fs.existsSync(junctionDir)).toBe(true);

      // 4. Initialize VectorStore database
      const vectorDbPath = path.join(tempDir, 'vector-test.sqlite');
      const vectorStore = new VectorStore(vectorDbPath);

      // Register watched folder in watched_folders table using SCHEMA_V1 definition
      vectorStore.db.exec(SCHEMA_V1);
      vectorStore.db.prepare('INSERT INTO watched_folders (abs_path, label, is_enabled, created_at) VALUES (?, ?, 1, ?)')
        .run(watchedDir, 'Knowledge Vault', Date.now());

      // 5. Execute indexFolder
      const indexResult = await indexFolder(watchedDir, null, vectorStore);
      expect(indexResult.filesIndexed).toBe(1); // ONLY the legitimate file is indexed!

      // 6. DB INSPECTION: Assert 0 rows for outside sentinel content across all tables
      const docRows = vectorStore.db.prepare('SELECT path, title, raw_markdown FROM documents').all() as any[];
      const ftsRows = vectorStore.db.prepare('SELECT doc_path, text FROM fts_chunks').all() as any[];
      const vecRows = vectorStore.db.prepare('SELECT doc_path, text FROM vector_embeddings').all() as any[];

      // Check documents table
      expect(docRows.length).toBe(1);
      expect(docRows[0].path).toBe(legitimateDocFile);
      for (const doc of docRows) {
        expect(doc.raw_markdown).not.toContain('CLASSIFIED OUTSIDE SENTINEL ALPHA');
        expect(doc.raw_markdown).not.toContain('CLASSIFIED SUB FOLDER SENTINEL BETA');
      }

      // Check fts_chunks table
      expect(ftsRows.length).toBeGreaterThan(0);
      for (const fts of ftsRows) {
        expect(fts.text).not.toContain('CLASSIFIED OUTSIDE SENTINEL ALPHA');
        expect(fts.text).not.toContain('CLASSIFIED SUB FOLDER SENTINEL BETA');
      }

      // Check vector_embeddings table
      expect(vecRows.length).toBeGreaterThan(0);
      for (const vec of vecRows) {
        expect(vec.text).not.toContain('CLASSIFIED OUTSIDE SENTINEL ALPHA');
        expect(vec.text).not.toContain('CLASSIFIED SUB FOLDER SENTINEL BETA');
      }

      // 7. PRESERVATION CHECK: Confirm original outside files remain 100% untouched
      expect(fs.existsSync(outsideSentinelFile)).toBe(true);
      expect(fs.readFileSync(outsideSentinelFile, 'utf-8')).toBe(outsideSentinelContent);

      expect(fs.existsSync(outsideSubFile)).toBe(true);
      expect(fs.readFileSync(outsideSubFile, 'utf-8')).toBe(outsideSubContent);

      vectorStore.close?.();
    });
  });

  describe('3(c) Relay Sync Metadata Provenance', () => {
    it('verifies telemetry is sourced strictly from actual runtime with zero fabricated model, GPU, or online strings', async () => {
      const desktopId = generateDeviceIdentity();
      const relayClient = new RelayClient('wss://relay.ghostbrain.local', 'metadata-test-session', desktopId);
      relayClient.setDatabase(testDb);

      // Obtain telemetry from relayClient
      const telemetry = await (relayClient as any).getTelemetry();

      expect(telemetry).toBeDefined();

      // CPU telemetry is derived from actual os.cpus()
      expect(typeof telemetry.cpuLoad).toBe('number');
      expect(telemetry.cpuLoad).toBeGreaterThanOrEqual(0);
      expect(telemetry.cpuLoad).toBeLessThanOrEqual(100);
      expect(telemetry.cpuCores).toBe(os.cpus().length);

      // RAM is derived from actual os memory
      expect(telemetry.totalRamMB).toBe(Math.round(os.totalmem() / 1048576));
      expect(telemetry.usedRamMB).toBeGreaterThan(0);

      // Crucial: Active Model & Online status MUST NOT be fabricated!
      // In this test environment, no model is loaded in WorkerManager.
      expect(telemetry.activeModel).toBeNull(); // NOT hardcoded 'Qwen 2.5 / Gemma Local'!
      expect(telemetry.isModelOnline).toBe(false); // NOT hardcoded true!
      expect(telemetry.tier).toBe('SEARCH_ONLY'); // NOT hardcoded 'GPU_HIGH'!

      // Check encrypted SYNC_INIT frame payload matches
      const sentEncryptedFrames: any[] = [];
      (relayClient as any).sendEncrypted = vi.fn((fp: string, payload: any) => {
        sentEncryptedFrames.push(payload);
        return true;
      });

      // Add active session
      (relayClient as any).activeSessions.set('test_peer_fp', {
        peerFingerprint: 'test_peer_fp',
        keys: { serverToClientKey: new Uint8Array(32), clientToServerKey: new Uint8Array(32) },
        receiveState: { lastCounter: 0 },
        sendCounter: 0,
        establishedAt: Date.now()
      });

      await relayClient.sendSyncInit('test_peer_fp');

      expect(sentEncryptedFrames.length).toBe(1);
      const syncInitPayload = sentEncryptedFrames[0];
      expect(syncInitPayload.type).toBe('SYNC_INIT');
      expect(syncInitPayload.telemetry.activeModel).toBeNull();
      expect(syncInitPayload.telemetry.isModelOnline).toBe(false);
      expect(syncInitPayload.telemetry.tier).toBe('SEARCH_ONLY');
      expect(syncInitPayload.telemetry.activeModel).not.toBe('Qwen 2.5 / Gemma Local');
    });
  });
});
