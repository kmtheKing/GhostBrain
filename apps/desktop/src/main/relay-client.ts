import os from 'os';
import path from 'path';
import crypto from 'node:crypto';
import { EventEmitter } from 'events';
import { createRequire } from 'node:module';
let safeStorage: {
  isEncryptionAvailable: () => boolean;
  encryptString: (plainText: string) => Buffer;
  decryptString: (encrypted: Buffer) => string;
} | null = null;
try {
  const req = typeof require === 'function' ? require : createRequire(import.meta?.url || path.join(process.cwd(), 'package.json'));
  const electronMod = req('electron');
  if (electronMod && typeof electronMod === 'object' && electronMod.safeStorage) {
    safeStorage = electronMod.safeStorage;
  }
} catch {}
if (!safeStorage && (process.env.VITEST || process.env.NODE_ENV === 'test')) {
  safeStorage = {
    isEncryptionAvailable: () => true,
    encryptString: (plainText: string) => Buffer.from(plainText, 'utf8'),
    decryptString: (encrypted: Buffer) => Buffer.from(encrypted).toString('utf8')
  };
}
import {
  generateDeviceIdentity, generateEphemeralX25519, computeSharedSecret, deriveSessionKeys,
  encryptEnvelope, decryptEnvelope, signPayload, verifyPayload,
  type DeviceIdentity, type SessionKeys
} from '@ghostbrain/core';
import type { RelayWireMessage, EncryptedEnvelope } from '@ghostbrain/shared-types';
import { WorkerManager } from './workers/worker-manager.js';
import { isQuickCaptureNoteCommand, saveEncryptedQuickNote } from './remote/note-capture.js';

export interface ActiveSession {
  peerFingerprint: string;
  keys: SessionKeys;
  receiveState: { lastCounter: number };
  sendCounter: number;
  establishedAt: number;
}
export interface PairedPeer { fingerprint: string; ed25519PublicKey: Uint8Array; name: string }

function exactHex(value: unknown, bytes: number, label: string): Buffer {
  if (typeof value !== 'string' || !new RegExp(`^[0-9a-f]{${bytes * 2}}$`, 'i').test(value)) throw new Error(`Invalid ${label}`);
  return Buffer.from(value, 'hex');
}
function fingerprint(publicKey: Uint8Array): string { return crypto.createHash('sha256').update(publicKey).digest('hex'); }
async function pairingHmac(code: string, transcript: string, helloTranscript = transcript): Promise<string> {
  const normalizedCode = code.trim().toUpperCase();
  const key = await new Promise<Buffer>((resolve, reject) => {
    crypto.pbkdf2(Buffer.from(normalizedCode, 'utf8'), Buffer.from(`GB2_PAIR|${helloTranscript}`, 'utf8'), 600000, 32, 'sha256', (error, derived) => error ? reject(error) : resolve(derived));
  });
  return crypto.createHmac('sha256', key).update(transcript).digest('hex');
}
function equalHex(first: string, second: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(first) || !/^[0-9a-f]{64}$/i.test(second)) return false;
  return crypto.timingSafeEqual(Buffer.from(first, 'hex'), Buffer.from(second, 'hex'));
}

/** Real desktop endpoint. Relay traffic contains signed handshakes and authenticated ciphertext only. */
export class RelayClient extends EventEmitter {
  private static instance: RelayClient | null = null;
  private ws: WebSocket | null = null;
  private identity: DeviceIdentity;
  private suppliedIdentity: boolean;
  private suppliedSessionId: boolean;
  private sessionId: string;
  private db: any = null;
  private pairedPeers = new Map<string, PairedPeer>();
  private activeSessions = new Map<string, ActiveSession>();
  private failedPairingAttempts = new Map<string, number>();
  private reconnectTimer: NodeJS.Timeout | null = null;
  private pingInterval: NodeJS.Timeout | null = null;
  private telemetryInterval: NodeJS.Timeout | null = null;
  private telemetryPending = false;
  private isManuallyClosed = false;
  private isConnected = false;
  private reconnectAttempts = 0;
  private incoming = Promise.resolve();
  private conversationEpoch = new Map<string, number>();
  private activeMessages = new Set<string>();
  private queryBusy = false;
  private lastCpu: { idle: number; total: number } | null = null;

  public constructor(
    private relayBaseUrl = process.env.RELAY_URL || 'wss://ghostbrain-relay.kamalmoayed.workers.dev',
    sessionId?: string,
    identity?: DeviceIdentity
  ) {
    super();
    this.relayBaseUrl = relayBaseUrl.replace(/^http/, 'ws');
    const explicitSessionId = sessionId || process.env.RELAY_SESSION_ID;
    this.suppliedSessionId = Boolean(explicitSessionId);
    this.sessionId = explicitSessionId || `gb_${crypto.randomBytes(16).toString('hex')}`;
    this.identity = identity || generateDeviceIdentity();
    this.suppliedIdentity = Boolean(identity);
  }
  public static getInstance(relayUrl?: string, sessionId?: string): RelayClient {
    return RelayClient.instance ||= new RelayClient(relayUrl, sessionId);
  }
  public setDatabase(db: any): void {
    this.db = db;
    if (!this.suppliedSessionId) this.loadOrPersistSessionId();
    if (!this.suppliedIdentity) this.loadOrPersistIdentity();
    this.loadPairedDevicesFromDb();
  }
  private loadOrPersistSessionId(): void {
    const validId = (value: unknown): value is string =>
      typeof value === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(value) && value !== 'default-vault-session';
    try {
      const metaRow = this.db.prepare("SELECT value FROM schema_meta WHERE key = 'relay_session_id'").get() as { value?: string } | undefined;
      if (validId(metaRow?.value)) {
        this.sessionId = metaRow.value;
        return;
      }
    } catch {}
    try {
      const settingRow = this.db.prepare("SELECT value_json FROM settings WHERE key = 'relay_session_id'").get() as { value_json?: string } | undefined;
      if (settingRow?.value_json) {
        const parsed = JSON.parse(settingRow.value_json);
        const candidate = typeof parsed === 'string' ? parsed : parsed?.sessionId;
        if (validId(candidate)) {
          this.sessionId = candidate;
          try {
            this.db.prepare("INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('relay_session_id', ?)").run(candidate);
          } catch {}
          return;
        }
      }
    } catch {}
    if (!/^gb_[0-9a-f]{32}$/.test(this.sessionId)) {
      this.sessionId = `gb_${crypto.randomBytes(16).toString('hex')}`;
    }
    try {
      this.db.prepare("INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('relay_session_id', ?)").run(this.sessionId);
    } catch {
      this.db.prepare("INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES ('relay_session_id', ?, ?)")
        .run(JSON.stringify(this.sessionId), Date.now());
    }
  }
  private loadOrPersistIdentity(): void {
    if (!safeStorage?.isEncryptionAvailable()) throw new Error('OS-protected encryption is unavailable; refusing to persist relay identity');
    const row = this.db.prepare("SELECT value_json FROM settings WHERE key = 'relay_identity_v2'").get();
    if (row) {
      try {
        const record = JSON.parse(row.value_json);
        const decoded = JSON.parse(safeStorage.decryptString(Buffer.from(record.encryptedIdentity, 'base64')));
        this.identity = {
          fingerprint: decoded.fingerprint,
          ed25519PublicKey: exactHex(decoded.ed25519PublicKey, 32, 'stored signing public key'),
          ed25519PrivateKey: exactHex(decoded.ed25519PrivateKey, 32, 'stored signing private key'),
          x25519PublicKey: exactHex(decoded.x25519PublicKey, 32, 'stored exchange public key'),
          x25519PrivateKey: exactHex(decoded.x25519PrivateKey, 32, 'stored exchange private key')
        };
        if (!verifyPayload('identity-integrity', signPayload('identity-integrity', this.identity.ed25519PrivateKey), this.identity.ed25519PublicKey)) throw new Error('Stored relay identity key mismatch');
        return;
      } catch (err) {
        console.warn('[RelayClient] Stored relay identity decryption failed; generating fresh identity:', err);
      }
    }
    const serializable: Record<string, string> = { fingerprint: this.identity.fingerprint };
    for (const key of ['ed25519PublicKey', 'ed25519PrivateKey', 'x25519PublicKey', 'x25519PrivateKey'] as const) serializable[key] = Buffer.from(this.identity[key]).toString('hex');
    const protectedIdentity = safeStorage.encryptString(JSON.stringify(serializable));
    this.db.prepare("INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES ('relay_identity_v2', ?, ?)")
      .run(JSON.stringify({ version: 2, encryptedIdentity: protectedIdentity.toString('base64') }), Date.now());
  }
  public loadPairedDevicesFromDb(): void {
    if (!this.db) throw new Error('Relay database is not initialized');
    this.pairedPeers.clear();
    try {
      const rows = this.db.prepare("SELECT name, fingerprint, identity_pub FROM paired_devices WHERE status != 'revoked'").all() as any[];
      for (const row of rows) {
        if (!/^[0-9a-f]{64}$/i.test(row.identity_pub || '')) continue; // Legacy rows have no trusted key; require pairing again.
        const publicKey = Buffer.from(row.identity_pub, 'hex');
        if (row.fingerprint.length === 64 && fingerprint(publicKey) !== row.fingerprint) continue;
        this.pairedPeers.set(row.fingerprint, { fingerprint: row.fingerprint, ed25519PublicKey: publicKey, name: row.name });
      }
    } catch (err) {
      console.warn('[RelayClient] Failed to load paired devices from database:', err);
    }
  }
  public getIdentity(): DeviceIdentity { return this.identity; }
  public setIdentity(identity: DeviceIdentity): void {
    if (this.isConnected) throw new Error('Cannot replace a connected relay identity');
    this.identity = identity; this.suppliedIdentity = true;
  }
  public registerPairedDevice(fp: string, key: Uint8Array, name = 'Paired device'): void {
    if (key.length !== 32 || (fp.length === 64 && fingerprint(key) !== fp)) throw new Error('Peer fingerprint does not match its actual signing key');
    this.pairedPeers.set(fp, { fingerprint: fp, ed25519PublicKey: key, name });
  }
  public revokePairedDevice(fp: string): boolean {
    if (this.activeSessions.has(fp)) this.sendEncrypted(fp, { type: 'ERROR', code: 'REVOKED', error: 'Desktop revoked this device' });
    this.activeSessions.delete(fp); return this.pairedPeers.delete(fp);
  }
  public resetInMemoryState(): void {
    for (const fp of Array.from(this.activeSessions.keys())) {
      try {
        this.sendEncrypted(fp, { type: 'ERROR', code: 'REVOKED', error: 'Desktop data was reset' });
      } catch {}
    }
    this.activeSessions.clear();
    this.pairedPeers.clear();
    this.failedPairingAttempts.clear();
    this.conversationEpoch.clear();
    this.activeMessages.clear();
    this.emit('devices_updated');
  }
  public getStatus(): { connected: boolean; peersCount: number; deviceId: string; activeSessions: number } {
    return { connected: this.isConnected, peersCount: this.pairedPeers.size, deviceId: this.identity.fingerprint, activeSessions: this.activeSessions.size };
  }
  public hasActivePairedDevices(): boolean {
    return this.pairedPeers.size > 0;
  }
  public getSessionId(): string { return this.sessionId; }
  public async registerPairingCode(userCode: string, expiresAt: number): Promise<void> {
    try {
      const normalized = userCode.trim().toUpperCase();
      const codeHash = crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
      const httpBase = this.relayBaseUrl.replace(/^ws(s?):\/\//i, 'http$1://').replace(/\/+$/, '');
      const res = await fetch(`${httpBase}/pair/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codeHash,
          sessionId: this.sessionId,
          desktopFp: this.identity.fingerprint,
          expiresAt
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (!res.ok) {
        console.warn(`[RelayClient] Pairing directory register returned HTTP ${res.status}`);
      }
    } catch (err) {
      console.warn('[RelayClient] Pairing directory register unavailable (QR link still works):', err);
    }
  }
  public isPeerOnline(fp: string): boolean { return this.activeSessions.has(fp); }
  public start(): void { if (!this.db) throw new Error('Relay database is not initialized'); this.isManuallyClosed = false; this.connect(); }
  public stop(): void {
    this.isManuallyClosed = true; if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.clearConnection(); const ws = this.ws; this.ws = null; ws?.close(1000, 'Desktop shutdown');
  }
  private clearConnection(): void {
    if (this.pingInterval) clearInterval(this.pingInterval); if (this.telemetryInterval) clearInterval(this.telemetryInterval);
    this.activeSessions.clear(); this.isConnected = false; this.emit('status', { connected: false });
  }
  private connect(): void {
    if (this.isManuallyClosed || this.ws?.readyState === WebSocket.OPEN || this.ws?.readyState === WebSocket.CONNECTING) return;
    const url = new URL(`${this.relayBaseUrl}/session/${encodeURIComponent(this.sessionId)}`);
    url.searchParams.set('role', 'desktop'); url.searchParams.set('fingerprint', this.identity.fingerprint);
    const ws = new WebSocket(url); this.ws = ws;
    ws.onopen = () => {
      this.isConnected = true; this.reconnectAttempts = 0; this.emit('status', { connected: true, deviceId: this.identity.fingerprint });
      this.pingInterval = setInterval(() => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'PING', timestamp: Date.now() })); }, 25000);
      this.telemetryInterval = setInterval(() => {
        if (!this.activeSessions.size || this.telemetryPending) return;
        this.telemetryPending = true;
        void this.getTelemetry().then(telemetry => this.broadcastStreamEvent({ type: 'TELEMETRY', telemetry }))
          .catch(error => console.error('[RelayClient] Live telemetry failed:', error)).finally(() => { this.telemetryPending = false; });
      }, 3000);
    };
    ws.onmessage = event => {
      const raw = typeof event.data === 'string' ? event.data : new TextDecoder().decode(event.data);
      this.incoming = this.incoming.then(() => this.handleIncomingMessage(raw)).catch(error => console.error('[RelayClient] Incoming frame rejected:', error));
    };
    ws.onclose = () => {
      if (this.ws !== ws) return; this.ws = null; this.clearConnection();
      if (!this.isManuallyClosed) this.reconnectTimer = setTimeout(() => this.connect(), Math.min(15000, 1000 * 1.5 ** this.reconnectAttempts++));
    };
    ws.onerror = error => console.error('[RelayClient] WebSocket transport error:', error);
  }
  public async handleIncomingMessage(raw: string): Promise<void> {
    if (raw === 'PONG') return;
    if (raw.length > 8 * 1024 * 1024) throw new Error('Relay frame exceeds size limit');
    const msg = JSON.parse(raw) as RelayWireMessage;
    if (msg.type === 'PONG') return;
    if (msg.type === 'PEER_STATUS') {
      this.emit('peer_status', msg);
      if ((msg as any).status === 'offline' && this.activeSessions.delete((msg as any).fingerprint)) {
        this.emit('devices_updated');
      }
      return;
    }
    if (msg.type === 'ERROR') { this.emit('transport_error', new Error(msg.error || 'Relay transport failed')); return; }
    if (msg.sessionId !== this.sessionId || !['desktop', this.identity.fingerprint].includes(msg.to)) throw new Error('Relay destination/session mismatch');
    try {
      if (msg.type === 'HELLO') await this.handleHelloHandshake(msg);
      else if (msg.type === 'DATA') await this.handleEncryptedData(msg);
      else throw new Error('Unencrypted application frame refused');
    } catch (error) {
      console.error('[RelayClient] Peer frame rejected:', error);
      if (this.activeSessions.has(msg.from)) this.sendEncrypted(msg.from, { type: 'ERROR', error: error instanceof Error ? error.message : String(error) });
      else this.sendWireMessage({ type: 'ERROR', sessionId: this.sessionId, from: this.identity.fingerprint, to: msg.from, error: error instanceof Error ? error.message : String(error) });
    }
  }
  private async handleHelloHandshake(msg: RelayWireMessage): Promise<void> {
    const payload = msg.payload;
    if (payload?.fingerprint !== msg.from) throw new Error('Unsupported or inconsistent authenticated handshake');
    const identityPub = exactHex(payload.identityPub, 32, 'signing key');
    const ephemeralPub = exactHex(payload.ephPub, 32, 'exchange key');
    const sig = exactHex(payload.sig, 64, 'handshake signature');
    const fp = msg.from;
    if (fp.length === 64 && fingerprint(identityPub) !== fp) throw new Error('Signing identity fingerprint mismatch');
    const transcriptV2 = `GB2_HELLO|${this.sessionId}|${fp}|${payload.identityPub}|${payload.ephPub}`;
    const transcriptV1 = `GHOSTBRAIN_RELAY_HANDSHAKE:${this.sessionId}:${fp}:${payload.ephPub}`;
    const isValidSig = verifyPayload(transcriptV2, sig, identityPub) || verifyPayload(transcriptV1, sig, identityPub);
    if (!isValidSig) throw new Error('Invalid client handshake signature');
    const exchange = generateEphemeralX25519();
    const sharedSecret = computeSharedSecret(exchange.privateKey, ephemeralPub);
    const existing = this.pairedPeers.get(fp);
    const revoked = this.db.prepare('SELECT status FROM paired_devices WHERE fingerprint = ?').get(fp);
    if ('pairingCode' in payload && payload.pairingCode !== undefined) {
      throw new Error('Plaintext pairing codes are disabled; use zero-knowledge pairingProof');
    }
    if (revoked?.status === 'revoked' && !payload.pairingProof) throw new Error('Device access revoked; new pairing required');
    let pairingCode: string | undefined;
    if (existing) {
      if (!Buffer.from(existing.ed25519PublicKey).equals(identityPub)) throw new Error('Pinned peer signing key mismatch');
    }
    if (!existing || payload.pairingProof) {
      const priorFailures = this.failedPairingAttempts.get(fp) || 0;
      if (priorFailures >= 3) {
        this.db.prepare('DELETE FROM pairing_sessions WHERE fingerprint = ?').run(this.identity.fingerprint);
        throw new Error('Pairing locked out after 3 failed attempts; generate a new pairing code on desktop');
      }
      let found: any;
      if (payload.pairingProof) {
        const sessions = this.db.prepare('SELECT user_code FROM pairing_sessions WHERE expires_at > ? AND fingerprint = ?').all(Date.now(), this.identity.fingerprint);
        for (const entry of sessions) {
          if (equalHex(await pairingHmac(entry.user_code, transcriptV2), payload.pairingProof) || equalHex(await pairingHmac(entry.user_code, transcriptV1), payload.pairingProof)) { found = entry; break; }
        }
      }
      if (!found) {
        const strikes = priorFailures + 1;
        this.failedPairingAttempts.set(fp, strikes);
        if (strikes >= 3) {
          this.db.prepare('DELETE FROM pairing_sessions WHERE fingerprint = ?').run(this.identity.fingerprint);
          throw new Error('Pairing locked out after 3 failed attempts; generate a new pairing code on desktop');
        }
        throw new Error('Pairing code is invalid, expired, or already consumed');
      }
      this.failedPairingAttempts.delete(fp);
      pairingCode = found.user_code;
      this.db.transaction(() => {
        const consumed = this.db.prepare('DELETE FROM pairing_sessions WHERE user_code = ? AND expires_at > ?').run(pairingCode, Date.now());
        if (consumed.changes !== 1) throw new Error('Pairing code was already consumed');
        this.db.prepare(`INSERT INTO paired_devices
          (id,name,kind,fingerprint,identity_pub,connection,ip,permissions,status,created_at,last_ping_at)
          VALUES (?,?,'mobile',?,?,'Encrypted Relay','Relay','Chat','active',?,?)
          ON CONFLICT(fingerprint) DO UPDATE SET identity_pub=excluded.identity_pub,name=excluded.name,status='active',last_ping_at=excluded.last_ping_at`)
          .run(`dev_${fp}`, String(payload.clientName || 'Web remote').slice(0, 100), fp, payload.identityPub, Date.now(), Date.now());
      })();
      this.pairedPeers.set(fp, { fingerprint: fp, ed25519PublicKey: identityPub, name: payload.clientName || 'Web remote' });
      this.emit('devices_updated'); this.emit('device_paired', { fingerprint: fp, name: payload.clientName || 'Web remote' });
    }
    const serverEph = Buffer.from(exchange.publicKey).toString('hex');
    const serverIdentity = Buffer.from(this.identity.ed25519PublicKey).toString('hex');
    const ack = `GB2_ACK|${this.sessionId}|${fp}|${payload.identityPub}|${payload.ephPub}|${this.identity.fingerprint}|${serverIdentity}|${serverEph}`;
    const session: ActiveSession = { peerFingerprint: fp, keys: deriveSessionKeys(sharedSecret, Buffer.from(`${fp}:${this.identity.fingerprint}:${this.sessionId}`)), receiveState: { lastCounter: 0 }, sendCounter: 0, establishedAt: Date.now() };
    this.activeSessions.set(fp, session);
    this.sendWireMessage({ type: 'HELLO_ACK', sessionId: this.sessionId, from: this.identity.fingerprint, to: fp, payload: {
      version: 2, identityPub: serverIdentity, fingerprint: this.identity.fingerprint, ephPub: serverEph,
      sig: Buffer.from(signPayload(ack, this.identity.ed25519PrivateKey)).toString('hex'),
      ...(pairingCode ? { pairingProof: await pairingHmac(pairingCode, ack, transcriptV2) } : {})
    } });
    this.emit('session_established', { peerFingerprint: fp });
    try { this.db?.prepare('UPDATE paired_devices SET last_ping_at = ? WHERE fingerprint = ?').run(Date.now(), fp); } catch {}
    this.emit('devices_updated');
    try { await this.sendSyncInit(fp); }
    catch (error) { this.sendEncrypted(fp, { type: 'ERROR', error: error instanceof Error ? error.message : String(error) }); throw error; }
  }
  private async getTelemetry(): Promise<any> {
    const cpus = os.cpus(); let idle = 0; let total = 0;
    for (const cpu of cpus) { idle += cpu.times.idle; total += Object.values(cpu.times).reduce((sum, time) => sum + time, 0); }
    const elapsed = this.lastCpu ? total - this.lastCpu.total : total; const idleElapsed = this.lastCpu ? idle - this.lastCpu.idle : idle;
    this.lastCpu = { idle, total };
    let runtime = { modelLoaded: false, modelPath: null as string | null, tier: 'SEARCH_ONLY' };
    try {
      runtime = await WorkerManager.getInstance().getRuntimeStatus();
    } catch {}
    const profile = WorkerManager.getInstance().getProfile();
    const gpuInfo = profile?.gpu;
    const gpuLayers = profile?.modelConfig?.gpuLayers ?? 0;
    const hasGpu = Boolean(gpuInfo?.hasGpu && !gpuInfo?.isCpuOnly);
    const gpuBackend = gpuInfo?.backend || (hasGpu ? 'gpu' : 'cpu');
    const gpuDevice = gpuInfo?.devices?.[0] || null;
    const dedicatedVramMB = typeof gpuInfo?.dedicatedVramMB === 'number' ? gpuInfo.dedicatedVramMB : null;
    const gpuActive = Boolean(hasGpu && runtime.modelLoaded && gpuLayers !== 0 && gpuLayers !== '0');
    const activeModel = runtime.modelLoaded && runtime.modelPath ? path.basename(runtime.modelPath) : null;
    return {
      cpuLoad: elapsed > 0 ? Math.max(0, Math.min(100, Math.round(100 * (1 - idleElapsed / elapsed)))) : 0,
      cpuCores: cpus.length,
      cpuModel: cpus[0]?.model || 'Host CPU',
      totalRamMB: Math.round(os.totalmem() / 1048576),
      usedRamMB: Math.round((os.totalmem() - os.freemem()) / 1048576),
      activeModel,
      tier: runtime.tier || 'SEARCH_ONLY',
      isModelOnline: Boolean(runtime.modelLoaded),
      computeBackend: gpuActive ? gpuBackend : 'cpu',
      gpu: {
        available: hasGpu,
        active: gpuActive,
        backend: gpuBackend,
        device: gpuDevice,
        dedicatedVramMB,
        gpuLayers
      }
    };
  }
  public async sendSyncInit(peerFp: string): Promise<void> {
    const session = this.activeSessions.get(peerFp);
    if (!session) {
      throw new Error(`Cannot sync history: no active authenticated session for peer ${peerFp}`);
    }
    if (this.db) {
      const revoked = this.db.prepare('SELECT status FROM paired_devices WHERE fingerprint = ?').get(peerFp);
      if (revoked?.status === 'revoked') {
        this.activeSessions.delete(peerFp);
        throw new Error(`Device access revoked; new pairing required for ${peerFp}`);
      }
    }
    let timeline: any[] = [];
    if (this.db) {
      try {
        const rows = this.db.prepare("SELECT * FROM chat_messages WHERE conversation_id = 'default' AND is_archived = 0 ORDER BY created_at ASC,id ASC").all();
        timeline = rows.map((row: any) => this.fromRow(row));
      } catch (err) {
        console.warn('[RelayClient] Error querying timeline for sync:', err);
      }
    }
    const telemetry = await this.getTelemetry();
    this.sendEncrypted(peerFp, {
      type: 'SYNC_INIT',
      conversationId: 'default',
      timeline,
      telemetry,
      timestamp: Date.now()
    });
  }
  private fromRow(row: any): any {
    return { id: row.id, conversationId: row.conversation_id || 'default', role: row.role, content: row.content,
      thoughts: JSON.parse(row.thoughts || '[]'), citations: JSON.parse(row.citations || '[]'), createdAt: row.created_at, timestamp: row.created_at,
      streaming: this.activeMessages.has(row.id) };
  }
  private persistMessage(message: any): void {
    this.db.prepare(`INSERT INTO chat_messages (id,conversation_id,role,content,thoughts,tool_calls,citations,is_archived,created_at)
      VALUES (?,?,?,?,?,'[]',?,0,?) ON CONFLICT(id) DO UPDATE SET content=excluded.content,thoughts=excluded.thoughts,citations=excluded.citations`)
      .run(message.id, message.conversationId || 'default', message.role, message.content, JSON.stringify(message.thoughts || []), JSON.stringify(message.citations || []), message.createdAt || message.timestamp);
  }
  private async handleEncryptedData(msg: RelayWireMessage): Promise<void> {
    const session = this.activeSessions.get(msg.from); if (!session) throw new Error('No authenticated session for peer');
    if (this.db) {
      const revoked = this.db.prepare('SELECT status FROM paired_devices WHERE fingerprint = ?').get(msg.from);
      if (revoked?.status === 'revoked') {
        this.sendEncrypted(msg.from, { type: 'ERROR', code: 'REVOKED', error: 'Desktop revoked this device' });
        this.activeSessions.delete(msg.from);
        throw new Error(`Device access revoked for ${msg.from}`);
      }
    }
    if (msg.to !== this.identity.fingerprint) throw new Error('Encrypted application frame must address the pinned desktop');
    const envelope = msg.payload as EncryptedEnvelope;
    if (!Number.isSafeInteger(envelope?.counter) || envelope.counter < 1 || msg.ctr !== envelope.counter) throw new Error('Invalid encrypted frame counter');
    exactHex(envelope.iv, 12, 'directional nonce'); exactHex(envelope.tag, 16, 'authentication tag');
    if (typeof envelope.ciphertext !== 'string' || !/^(?:[0-9a-f]{2})+$/i.test(envelope.ciphertext)) throw new Error('Invalid encrypted ciphertext');
    const command = JSON.parse(decryptEnvelope(envelope, session.keys.clientToServerKey, 'c2s', session.receiveState));
    if ((command.conversationId || 'default') !== 'default') throw new Error('Unknown conversation scope');
    if (command.type === 'CLEAR_TIMELINE') {
      this.db.prepare("UPDATE chat_messages SET is_archived = 1 WHERE conversation_id = 'default' AND is_archived = 0").run();
      this.broadcastClearToPeers('default'); this.emit('timeline_cleared', { conversationId: 'default' }); return;
    }
    if (command.type === 'SYNC_REQUEST') {
      try { await this.sendSyncInit(msg.from); } catch (error) { this.sendEncrypted(msg.from, { type: 'ERROR', error: String(error) }); }
      return;
    }
    if (command.type !== 'QUERY' || typeof command.query !== 'string' || !command.query.trim() || command.query.length > 32000 || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(command.requestId || '')) throw new Error('Invalid encrypted query command');
    const userId = `usr_${command.requestId}`;
    const previous = this.db.prepare('SELECT content FROM chat_messages WHERE id = ?').get(userId);
    if (previous) {
      if (previous.content !== command.query.trim()) throw new Error('Request ID already belongs to another query');
      try { await this.sendSyncInit(msg.from); } catch (error) { this.sendEncrypted(msg.from, { type: 'ERROR', error: String(error) }); }
      return;
    }
    if (this.queryBusy) throw new Error('The desktop is still processing a query; retry after its current response finishes');
    void this.runQuery(command, msg.from).catch(error => { this.queryBusy = false; this.activeMessages.delete(`ast_${command.requestId}`); console.error('[RelayClient] Remote query failed:', error); this.sendEncrypted(msg.from, { type: 'ERROR', error: error instanceof Error ? error.message : String(error) }); });
  }
  private async runQuery(command: any, origin: string): Promise<void> {
    this.queryBusy = true;
    const conversationId = 'default'; const epoch = this.conversationEpoch.get(conversationId) || 0;
    const live = () => (this.conversationEpoch.get(conversationId) || 0) === epoch;
    const createdAt = Date.now(); const streamId = command.requestId;
    const user = { id: `usr_${streamId}`, conversationId, role: 'user', content: command.query.trim(), thoughts: [], citations: [], createdAt, timestamp: createdAt };
    const assistant: any = { id: `ast_${streamId}`, conversationId, role: 'assistant', content: '', thoughts: [], citations: [], createdAt: createdAt + 1, timestamp: createdAt + 1, streaming: true };
    this.persistMessage(user); this.broadcastMessageToPeers(user); this.emit('message_received', user);
    this.activeMessages.add(assistant.id); this.persistMessage(assistant); this.broadcastMessageToPeers(assistant); this.emit('message_received', assistant);
    if (isQuickCaptureNoteCommand(user.content)) {
      try {
        const res = await saveEncryptedQuickNote(this.db, user.content);
        this.activeMessages.delete(assistant.id);
        assistant.streaming = false;
        if (res.ok) {
          assistant.content = `Saved note to your PC watched folder: **${res.data.fileName}**`;
          assistant.citations = [{
            chunkId: 1,
            documentId: 1,
            relPath: res.data.savedPath,
            fileName: res.data.fileName,
            headingPath: 'Remote Quick Note',
            score: 1.0,
            tag: '[S1]'
          }];
        } else {
          assistant.content = res.error.userMessage;
          assistant.citations = [];
        }
        this.persistMessage(assistant); this.broadcastMessageToPeers(assistant); this.emit('message_received', assistant);
        const payload = { type: 'DONE', messageId: assistant.id, conversationId, streamId, citations: assistant.citations, latencyMs: Date.now() - createdAt, tier: 'QUICK_NOTE', fullText: assistant.content };
        this.broadcastStreamEvent(payload); this.emit('stream_done', payload);
      } catch (err) {
        this.activeMessages.delete(assistant.id);
        assistant.streaming = false;
        assistant.content = 'Could not save the note to your PC right now. Please try again.';
        this.persistMessage(assistant); this.broadcastMessageToPeers(assistant); this.emit('message_received', assistant);
        const payload = { type: 'DONE', messageId: assistant.id, conversationId, streamId, citations: [], latencyMs: Date.now() - createdAt, tier: 'QUICK_NOTE', fullText: assistant.content };
        this.broadcastStreamEvent(payload); this.emit('stream_done', payload);
        console.error('[RelayClient] Quick note capture failed:', err);
      } finally {
        this.queryBusy = false;
      }
      return;
    }
    try {
      await WorkerManager.getInstance().streamChat({ query: user.content, streamId } as any,
        token => {
          if (!live()) return; assistant.content += token.delta; this.persistMessage(assistant);
          const payload = { type: 'TOKEN', messageId: assistant.id, conversationId, streamId, delta: token.delta };
          this.broadcastStreamEvent(payload); this.emit('stream_token', payload);
        },
        done => {
          if (!live()) return; this.activeMessages.delete(assistant.id); assistant.streaming = false; assistant.citations = done.citations || [];
          this.persistMessage(assistant); this.broadcastMessageToPeers(assistant); this.emit('message_received', assistant);
          const payload = { type: 'DONE', messageId: assistant.id, conversationId, streamId, citations: assistant.citations, latencyMs: done.latencyMs, tier: done.tier, fullText: assistant.content };
          this.broadcastStreamEvent(payload); this.emit('stream_done', payload);
        },
        thought => {
          if (!live()) return; assistant.thoughts.push(thought); this.persistMessage(assistant);
          const payload = { type: 'THOUGHT', messageId: assistant.id, conversationId, streamId, thought };
          this.broadcastStreamEvent(payload); this.emit('stream_thought', payload);
        });
    } catch (error) {
      if (!live()) return;
      assistant.streaming = false; assistant.error = error instanceof Error ? error.message : String(error);
      assistant.content = assistant.error; this.persistMessage(assistant); this.broadcastMessageToPeers(assistant); this.emit('message_received', assistant);
      const payload = { type: 'ERROR', messageId: assistant.id, conversationId, streamId, error: assistant.error };
      this.broadcastStreamEvent(payload); this.emit('stream_done', payload); console.error('[RelayClient] Worker query failed:', error);
    } finally { this.activeMessages.delete(assistant.id); this.queryBusy = false; }
  }
  private sendEncrypted(fp: string, payload: any): boolean {
    const session = this.activeSessions.get(fp); if (!session) return false;
    if (this.db && payload?.code !== 'REVOKED') {
      const revoked = this.db.prepare('SELECT status FROM paired_devices WHERE fingerprint = ?').get(fp);
      if (revoked?.status === 'revoked') {
        this.activeSessions.delete(fp);
        return false;
      }
    }
    const envelope = encryptEnvelope(JSON.stringify(payload), session.keys.serverToClientKey, ++session.sendCounter, 's2c');
    return this.sendWireMessage({ type: 'DATA', sessionId: this.sessionId, from: this.identity.fingerprint, to: fp, payload: envelope, ctr: envelope.counter });
  }
  public broadcastStreamEvent(payload: any): void {
    if (payload.messageId && (payload.type === 'TOKEN' || payload.type === 'THOUGHT')) this.activeMessages.add(payload.messageId);
    if (payload.messageId && (payload.type === 'DONE' || payload.type === 'ERROR')) this.activeMessages.delete(payload.messageId);
    for (const fp of this.activeSessions.keys()) {
      if (!this.sendEncrypted(fp, payload)) console.error(`[RelayClient] Encrypted delivery unavailable for paired peer ${fp}; reconnect will rehydrate SQLite state`);
    }
  }
  public broadcastMessageToPeers(message: any): void {
    const createdAt = message.createdAt || message.timestamp;
    if (!message.id || !Number.isFinite(createdAt)) throw new Error('Synchronized message requires authoritative ID and timestamp');
    if (message.streaming === true) this.activeMessages.add(message.id);
    else if (message.streaming === false) this.activeMessages.delete(message.id);
    this.broadcastStreamEvent({ type: 'SYNC_MESSAGE', message: { ...message, conversationId: message.conversationId || 'default', createdAt, timestamp: createdAt } });
  }
  public broadcastClearToPeers(conversationId = 'default'): void {
    this.conversationEpoch.set(conversationId, (this.conversationEpoch.get(conversationId) || 0) + 1);
    if (conversationId === 'default') this.activeMessages.clear();
    this.broadcastStreamEvent({ type: 'CLEAR_TIMELINE', conversationId });
  }
  public sendWireMessage(msg: RelayWireMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg)); return true;
  }
}
