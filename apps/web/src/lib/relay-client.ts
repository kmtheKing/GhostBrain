export interface HostTelemetry {
  cpuLoad: number; cpuCores: number; cpuModel: string; totalRamMB: number; usedRamMB: number;
  activeModel: string | null; tier: string; isModelOnline: boolean;
}
export interface RemoteChatMessage {
  id: string; conversationId: string; role: 'user' | 'assistant' | 'system'; content: string;
  thoughts?: string[]; citations?: any[]; createdAt: number; timestamp: number; streaming?: boolean;
}
export interface RelaySnapshot {
  status: 'disconnected' | 'connecting' | 'handshaking' | 'connected' | 'error';
  error: string | null; paired: boolean; timeline: RemoteChatMessage[];
  telemetry: HostTelemetry | null; isStreaming: boolean;
}
interface Identity { privateJwk: JsonWebKey; publicHex: string; fingerprint: string }
interface Pin { identityPub: string; fingerprint: string }
interface Envelope { counter: number; iv: string; tag: string; ciphertext: string }
export interface BrowserRelayOptions { relayUrl?: string; sessionId?: string; storage?: Storage }

const text = new TextEncoder();
const decoder = new TextDecoder();
const hex = (value: ArrayBuffer | Uint8Array) => [...new Uint8Array(value instanceof Uint8Array ? value : value)].map(v => v.toString(16).padStart(2, '0')).join('');
function unhex(value: string, length?: number): Uint8Array {
  if (typeof value !== 'string' || value.length % 2 || !/^[0-9a-f]*$/i.test(value) || (length !== undefined && value.length !== length * 2)) throw new Error('Invalid cryptographic hex field');
  return Uint8Array.from(value.match(/.{2}/g)?.map(v => parseInt(v, 16)) || []);
}
const buffer = (value: Uint8Array): ArrayBuffer => value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) as ArrayBuffer;
async function digest(publicHex: string): Promise<string> { return hex(await crypto.subtle.digest('SHA-256', buffer(unhex(publicHex, 32)))); }
async function hmac(code: string, transcript: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', buffer(text.encode(code)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, buffer(text.encode(transcript))));
}
async function verifyHmac(code: string, transcript: string, proof: string): Promise<boolean> {
  const key = await crypto.subtle.importKey('raw', buffer(text.encode(code)), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', key, buffer(unhex(proof, 32)), buffer(text.encode(transcript)));
}
async function verifySignature(publicHex: string, signature: string, transcript: string): Promise<boolean> {
  const key = await crypto.subtle.importKey('raw', buffer(unhex(publicHex, 32)), 'Ed25519', false, ['verify']);
  return crypto.subtle.verify('Ed25519', key, buffer(unhex(signature, 64)), buffer(text.encode(transcript)));
}
function nonce(counter: number, direction: 'c2s' | 's2c'): Uint8Array {
  if (!Number.isSafeInteger(counter) || counter < 1) throw new Error('Invalid encrypted frame counter');
  const value = new Uint8Array(12); value.set(text.encode(direction));
  new DataView(value.buffer).setBigUint64(4, BigInt(counter), false); return value;
}
export function normalizePairingCode(raw: string): string {
  let body = raw.trim().toUpperCase().replace(/[\s-]/g, '');
  if (body.startsWith('GB')) body = body.slice(2);
  if (!/^[2-9]{4}[A-Z]{4}$/.test(body)) throw new Error('Enter the complete GB-XXXX-XXXX code from your desktop.');
  return `GB-${body.slice(0, 4)}-${body.slice(4)}`;
}
function defaultRelayUrl(): string {
  const configured = (import.meta as ImportMeta & { env?: Record<string, string> }).env?.VITE_RELAY_URL;
  if (configured) return configured;
  if (typeof location !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return 'ws://localhost:8787';
  return '';
}

export class BrowserRelayClient {
  private storage: Storage;
  private relayUrl: string;
  private sessionId: string;
  private identity: Identity | null = null;
  private pin: Pin | null = null;
  private pinKey: string;
  private socket: WebSocket | null = null;
  private listeners = new Set<() => void>();
  private snapshot: RelaySnapshot;
  private pendingCode: string | null = null;
  private eph: CryptoKeyPair | null = null;
  private ephHex = '';
  private c2s: CryptoKey | null = null;
  private s2c: CryptoKey | null = null;
  private sendCounter = 0;
  private receiveCounter = 0;
  private inbound: Promise<void> = Promise.resolve();
  private outbound: Promise<void> = Promise.resolve();
  private connection: Promise<void> | null = null;
  private resolveConnection: (() => void) | null = null;
  private rejectConnection: ((error: Error) => void) | null = null;
  private deadline: ReturnType<typeof setTimeout> | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private retryCount = 0;
  private reconnectWanted = false;
  private connectionGeneration = 0;

  constructor(options: BrowserRelayOptions = {}) {
    this.storage = options.storage || localStorage;
    this.relayUrl = options.relayUrl || this.storage.getItem('ghostbrain_relay_url') || defaultRelayUrl();
    this.sessionId = options.sessionId || this.storage.getItem('ghostbrain_session_id') || 'default-vault-session';
    this.pinKey = `ghostbrain_remote_v2_desktop:${encodeURIComponent(this.relayUrl.replace(/\/$/, ''))}:${encodeURIComponent(this.sessionId)}`;
    const storedPin = this.storage.getItem(this.pinKey);
    if (storedPin) { try { const pin = JSON.parse(storedPin); unhex(pin.identityPub, 32); if (!/^[A-Z2-7]{20}$/.test(pin.fingerprint)) throw new Error('Invalid pinned fingerprint'); this.pin = pin; } catch { this.storage.removeItem(this.pinKey); } }
    this.snapshot = { status: 'disconnected', error: null, paired: Boolean(this.pin), timeline: [], telemetry: null, isStreaming: false };
  }
  getSnapshot = (): RelaySnapshot => this.snapshot;
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  private update(patch: Partial<RelaySnapshot>): void { this.snapshot = { ...this.snapshot, ...patch }; for (const listener of this.listeners) listener(); }
  private async getIdentity(): Promise<Identity> {
    if (this.identity) return this.identity;
    if (!crypto?.subtle) throw new Error('Secure WebCrypto is unavailable. Use HTTPS or localhost.');
    const stored = this.storage.getItem('ghostbrain_remote_v2_identity');
    if (stored) {
      const identity: Identity = JSON.parse(stored);
      if (await digest(identity.publicHex) !== identity.fingerprint) throw new Error('Stored browser identity is corrupt. Forget pairing and try again.');
      this.identity = identity; return identity;
    }
    const keys = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']) as CryptoKeyPair;
    const publicHex = hex(await crypto.subtle.exportKey('raw', keys.publicKey));
    this.identity = { privateJwk: await crypto.subtle.exportKey('jwk', keys.privateKey), publicHex, fingerprint: await digest(publicHex) };
    this.storage.setItem('ghostbrain_remote_v2_identity', JSON.stringify(this.identity)); return this.identity;
  }
  async pair(code: string): Promise<void> {
    const normalized = normalizePairingCode(code);
    this.disconnect(); this.pendingCode = normalized;
    this.update({ timeline: [], telemetry: null });
    return this.connect();
  }
  connect = (): Promise<void> => {
    if (this.snapshot.status === 'connected') return Promise.resolve();
    if (this.connection) return this.connection;
    if (!this.pendingCode && !this.pin) return Promise.reject(new Error('Pair with a desktop code first.'));
    if (!this.relayUrl) { const error = new Error('Relay URL is not configured. Set VITE_RELAY_URL to your deployed WSS relay.'); this.update({ status: 'error', error: error.message }); return Promise.reject(error); }
    this.reconnectWanted = true;
    if (this.retry) clearTimeout(this.retry); this.retry = null;
    const generation = ++this.connectionGeneration;
    this.update({ status: 'connecting', error: null, isStreaming: false });
    this.connection = new Promise<void>((resolve, reject) => { this.resolveConnection = resolve; this.rejectConnection = reject; });
    const connection = this.connection;
    this.deadline = setTimeout(() => this.fail(new Error('Desktop pairing or history synchronization timed out after 20 seconds.')), 20000);
    void this.openSocket(generation).catch(error => { if (generation === this.connectionGeneration) this.fail(error); }); return connection;
  };
  private async openSocket(generation: number): Promise<void> {
    const identity = await this.getIdentity();
    this.eph = await crypto.subtle.generateKey('X25519', true, ['deriveBits']) as CryptoKeyPair;
    this.ephHex = hex(await crypto.subtle.exportKey('raw', this.eph.publicKey));
    const transcript = `GB2_HELLO|${this.sessionId}|${identity.fingerprint}|${identity.publicHex}|${this.ephHex}`;
    const signing = await crypto.subtle.importKey('jwk', identity.privateJwk, 'Ed25519', false, ['sign']);
    const payload = { version: 2, fingerprint: identity.fingerprint, identityPub: identity.publicHex, ephPub: this.ephHex,
      sig: hex(await crypto.subtle.sign('Ed25519', signing, buffer(text.encode(transcript)))),
      ...(this.pendingCode ? { pairingProof: await hmac(this.pendingCode, transcript) } : {}), clientName: 'GhostBrain Web Remote' };
    if (generation !== this.connectionGeneration) return;
    const base = new URL(this.relayUrl); if (!['ws:', 'wss:'].includes(base.protocol)) throw new Error('Relay URL must use ws:// or wss://');
    if (typeof location !== 'undefined' && location.protocol === 'https:' && base.protocol !== 'wss:') throw new Error('HTTPS remote pages require a secure wss:// relay');
    base.pathname = `${base.pathname.replace(/\/$/, '')}/session/${encodeURIComponent(this.sessionId)}`;
    base.search = new URLSearchParams({ role: 'mobile', fingerprint: identity.fingerprint }).toString();
    const ws = new WebSocket(base.toString()); this.socket = ws; this.c2s = null; this.s2c = null; this.sendCounter = 0; this.receiveCounter = 0; this.inbound = Promise.resolve(); this.outbound = Promise.resolve();
    ws.onopen = () => { if (ws !== this.socket) return; this.update({ status: 'handshaking' }); ws.send(JSON.stringify({ type: 'HELLO', sessionId: this.sessionId, from: identity.fingerprint, to: this.pendingCode ? 'desktop' : this.pin!.fingerprint, payload })); };
    ws.onmessage = event => { if (ws !== this.socket) return; this.inbound = this.inbound.then(async () => { if (ws === this.socket) await this.receive(JSON.parse(String(event.data)), generation); }).catch(error => { if (ws === this.socket) this.fail(error); }); };
    ws.onerror = () => { if (ws === this.socket) this.fail(new Error(`WebSocket relay unreachable: ${this.relayUrl}`)); };
    ws.onclose = () => {
      if (ws !== this.socket) return; this.socket = null; this.c2s = null; this.s2c = null;
      if (this.snapshot.status !== 'error') this.update({ status: 'disconnected', isStreaming: false });
      this.rejectPending(new Error('Relay connection closed before synchronization completed.'));
      if (this.reconnectWanted && this.pin && !this.pendingCode) this.scheduleReconnect();
    };
  }
  private rejectPending(error: Error): void { if (this.deadline) clearTimeout(this.deadline); this.deadline = null; this.rejectConnection?.(error); this.resolveConnection = null; this.rejectConnection = null; this.connection = null; }
  private fail(error: unknown): void {
    const failure = error instanceof Error ? error : new Error(String(error));
    this.update({ status: 'error', error: failure.message, isStreaming: false }); this.rejectPending(failure);
    this.socket?.close(1000, 'Authentication or protocol failure');
  }
  private scheduleReconnect(): void {
    if (this.retry) return;
    this.retry = setTimeout(() => { this.retry = null; void this.connect().catch(() => {}); }, Math.min(30000, 500 * 2 ** this.retryCount++));
  }
  private async receive(msg: any, generation: number): Promise<void> {
    if (generation !== this.connectionGeneration) return;
    if (msg.type === 'PEER_STATUS' || msg.type === 'PONG') return;
    if (msg.type === 'ERROR') throw new Error(msg.error || 'Relay error');
    if (msg.sessionId !== this.sessionId || msg.to !== this.identity!.fingerprint) throw new Error('Relay frame addressed to a different session or identity');
    if (msg.type === 'HELLO_ACK') {
      if (this.s2c) throw new Error('Unexpected duplicate handshake acknowledgement');
      const payload = msg.payload; const ephemeral = this.eph!;
      if (payload?.version !== 2 || msg.from !== payload.fingerprint || !/^[A-Z2-7]{20}$/.test(payload.fingerprint)) throw new Error('Desktop identity fingerprint verification failed');
      const transcript = `GB2_ACK|${this.sessionId}|${this.identity!.fingerprint}|${this.identity!.publicHex}|${this.ephHex}|${payload.fingerprint}|${payload.identityPub}|${payload.ephPub}`;
      if (!await verifySignature(payload.identityPub, payload.sig, transcript)) throw new Error('Desktop signature verification failed');
      if (this.pendingCode) { if (!await verifyHmac(this.pendingCode, transcript, payload.pairingProof)) throw new Error('Desktop pairing proof does not match the entered code'); }
      else if (!this.pin || this.pin.fingerprint !== payload.fingerprint || this.pin.identityPub !== payload.identityPub) throw new Error('Desktop pinned identity changed. Pair again explicitly.');
      const peer = await crypto.subtle.importKey('raw', buffer(unhex(payload.ephPub, 32)), 'X25519', false, []);
      const shared = await crypto.subtle.deriveBits({ name: 'X25519', public: peer }, ephemeral.privateKey, 256);
      const material = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
      const salt = text.encode(`${this.identity!.fingerprint}:${payload.fingerprint}:${this.sessionId}`);
      const derive = (info: string) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: buffer(salt), info: buffer(text.encode(info)) }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      const c2s = await derive('ghostbrain/v1/client-to-server'); const s2c = await derive('ghostbrain/v1/server-to-client');
      if (generation !== this.connectionGeneration) return;
      this.c2s = c2s; this.s2c = s2c;
      this.pin = { fingerprint: payload.fingerprint, identityPub: payload.identityPub };
      this.storage.setItem(this.pinKey, JSON.stringify(this.pin)); this.update({ paired: true }); return;
    }
    if (msg.type !== 'DATA' || !this.s2c || msg.from !== this.pin?.fingerprint) throw new Error('Unauthenticated or plaintext application frame rejected');
    const envelope: Envelope = msg.payload;
    if (!Number.isSafeInteger(envelope.counter) || envelope.counter <= this.receiveCounter || envelope.iv !== hex(nonce(envelope.counter, 's2c')) || (msg.ctr !== undefined && msg.ctr !== envelope.counter)) throw new Error('Invalid or replayed encrypted frame');
    const ciphertext = unhex(envelope.ciphertext); const tag = unhex(envelope.tag, 16); const authenticated = new Uint8Array(ciphertext.length + tag.length); authenticated.set(ciphertext); authenticated.set(tag, ciphertext.length);
    const cleartext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buffer(nonce(envelope.counter, 's2c')), tagLength: 128 }, this.s2c, buffer(authenticated));
    if (generation !== this.connectionGeneration) return;
    this.receiveCounter = envelope.counter;
    this.apply(JSON.parse(decoder.decode(cleartext)));
  }
  private canonical(raw: any): RemoteChatMessage {
    if (!raw || typeof raw.id !== 'string' || !['user', 'assistant', 'system'].includes(raw.role) || typeof raw.content !== 'string') throw new Error('Invalid authoritative timeline message');
    const timestamp = raw.createdAt ?? raw.timestamp;
    if (!Number.isFinite(timestamp)) throw new Error('Timeline message has no valid creation timestamp');
    return { ...raw, conversationId: raw.conversationId || 'default', createdAt: timestamp, timestamp };
  }
  private upsert(raw: any): void {
    const message = this.canonical(raw); if (message.conversationId !== 'default') return;
    const messages = new Map(this.snapshot.timeline.map(m => [m.id, m])); messages.set(message.id, message);
    this.update({ timeline: [...messages.values()].sort((a, b) => a.createdAt - b.createdAt), ...(typeof message.streaming === 'boolean' ? { isStreaming: message.streaming } : {}) });
  }
  private apply(data: any): void {
    if (data.conversationId && data.conversationId !== 'default') return;
    if (data.type === 'SYNC_INIT') {
      if (!Array.isArray(data.timeline)) throw new Error('Desktop synchronization omitted its timeline');
      const messages = new Map<string, RemoteChatMessage>(); for (const raw of data.timeline) { const message = this.canonical(raw); if (message.conversationId === 'default') messages.set(message.id, message); }
      this.pendingCode = null; this.retryCount = 0;
      if (this.deadline) clearTimeout(this.deadline); this.deadline = null;
      this.update({ timeline: [...messages.values()].sort((a, b) => a.createdAt - b.createdAt), telemetry: data.telemetry || null, status: 'connected', error: null, paired: true, isStreaming: [...messages.values()].some(message => message.streaming) });
      this.resolveConnection?.(); this.resolveConnection = null; this.rejectConnection = null; this.connection = null; return;
    }
    if (data.type === 'SYNC_MESSAGE') { this.upsert(data.message); return; }
    if (data.type === 'TELEMETRY') { this.update({ telemetry: data.telemetry }); return; }
    if (data.type === 'CLEAR_TIMELINE') { this.update({ timeline: [], isStreaming: false }); return; }
    if (data.type === 'ERROR') {
      if (data.code === 'REVOKED' || /revoked/i.test(data.error || '')) { this.forgetPairing(); this.update({ status: 'error', error: data.error || 'Desktop revoked this device' }); return; }
      this.update({ error: data.error || 'Desktop request failed', isStreaming: false }); return;
    }
    if (['TOKEN', 'THOUGHT', 'DONE'].includes(data.type)) {
      if (data.message) this.upsert(data.message);
      const id = data.messageId || data.message?.id;
      const message = this.snapshot.timeline.find(m => m.id === id);
      if (!message) throw new Error(`Stream references unknown desktop message: ${id}`);
      if (data.type === 'TOKEN') this.upsert({ ...message, content: message.content + String(data.delta || '') });
      if (data.type === 'THOUGHT') this.upsert({ ...message, thoughts: [...message.thoughts || [], String(data.thought || '')] });
      if (data.type === 'DONE' && !data.message) this.upsert({ ...message, content: data.fullText ?? message.content, citations: data.citations ?? message.citations, streaming: false });
      this.update({ isStreaming: data.type !== 'DONE' }); return;
    }
    throw new Error(`Unknown encrypted desktop event: ${data.type}`);
  }
  private send(data: any): Promise<void> {
    if (this.snapshot.status !== 'connected' || !this.c2s || !this.pin || !this.socket) return Promise.reject(new Error('Authenticated desktop connection unavailable'));
    const socket = this.socket; const key = this.c2s; const pin = this.pin;
    const task = this.outbound.then(async () => {
      if (socket !== this.socket || socket.readyState !== WebSocket.OPEN) throw new Error('Desktop connection closed');
      const counter = ++this.sendCounter; const iv = nonce(counter, 'c2s');
      const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: buffer(iv), tagLength: 128 }, key, buffer(text.encode(JSON.stringify(data)))));
      if (socket !== this.socket || socket.readyState !== WebSocket.OPEN) throw new Error('Desktop connection changed during encryption');
      const envelope: Envelope = { counter, iv: hex(iv), tag: hex(encrypted.slice(-16)), ciphertext: hex(encrypted.slice(0, -16)) };
      socket.send(JSON.stringify({ type: 'DATA', sessionId: this.sessionId, from: this.identity!.fingerprint, to: pin.fingerprint, payload: envelope, ctr: counter }));
    });
    this.outbound = task.catch(() => {}); return task;
  }
  async sendQuery(query: string): Promise<void> {
    if (!query.trim()) return;
    if (this.snapshot.isStreaming) throw new Error('Wait for the current response to finish');
    await this.send({ type: 'QUERY', requestId: crypto.randomUUID(), query: query.trim(), conversationId: 'default' });
    this.update({ isStreaming: true, error: null });
  }
  async clearTimeline(): Promise<void> { await this.send({ type: 'CLEAR_TIMELINE', conversationId: 'default' }); }
  disconnect = (): void => {
    this.connectionGeneration++;
    this.reconnectWanted = false; if (this.retry) clearTimeout(this.retry); this.retry = null;
    const socket = this.socket; this.socket = null; socket?.close(1000, 'User disconnect');
    this.c2s = null; this.s2c = null; this.rejectPending(new Error('Connection canceled'));
    this.update({ status: 'disconnected', isStreaming: false });
  };
  forgetPairing = (): void => { this.disconnect(); this.pin = null; this.pendingCode = null; this.storage.removeItem(this.pinKey); this.storage.removeItem('ghostbrain_paired_token'); this.storage.removeItem('ghostbrain_pairing_code'); this.update({ paired: false, timeline: [], telemetry: null, error: null }); };
}

export const relayClient = new BrowserRelayClient();
