export interface HostGpuTelemetry {
  available: boolean;
  active: boolean;
  backend: string;
  device: string | null;
  dedicatedVramMB: number | null;
  gpuLayers: string | number;
}
export interface HostTelemetry {
  cpuLoad: number; cpuCores: number; cpuModel: string; totalRamMB: number; usedRamMB: number;
  activeModel: string | null; tier: string; isModelOnline: boolean;
  computeBackend?: string; gpu?: HostGpuTelemetry;
}
export interface RemoteChatMessage {
  id: string; conversationId: string; role: 'user' | 'assistant' | 'system'; content: string;
  thoughts?: string[]; citations?: any[]; createdAt: number; timestamp: number; streaming?: boolean;
}
export interface QueuedNote {
  id: string;
  title: string;
  body: string;
  payload: string;
  createdAt: number;
}
export interface RelaySnapshot {
  status: 'disconnected' | 'connecting' | 'handshaking' | 'connected' | 'error';
  error: string | null; paired: boolean; revoked: boolean; timeline: RemoteChatMessage[];
  telemetry: HostTelemetry | null; isStreaming: boolean; queuedNotes: QueuedNote[];
}
interface Identity { privateKeyObj?: CryptoKey; privateJwk?: JsonWebKey; privateHex?: string; publicHex: string; fingerprint: string }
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
async function sha256Hex(value: string): Promise<string> { return hex(await crypto.subtle.digest('SHA-256', buffer(text.encode(value)))); }

// --- Standard PBKDF2 + HMAC-SHA256 Pairing Proof (aligned with Desktop RFC 8628 protocol) ---
async function derivePairingKey(code: string, helloTranscript: string): Promise<CryptoKey> {
  const normalizedCode = code.trim().toUpperCase();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    buffer(text.encode(normalizedCode)),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: buffer(text.encode(`GB2_PAIR|${helloTranscript}`)),
      iterations: 600000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'HMAC', hash: 'SHA-256', length: 256 },
    false,
    ['sign', 'verify']
  );
}

async function computePairingProof(code: string, transcript: string, helloTranscript = transcript): Promise<string> {
  const key = await derivePairingKey(code, helloTranscript);
  const sig = await crypto.subtle.sign('HMAC', key, buffer(text.encode(transcript)));
  return hex(sig);
}

async function verifyPairingProof(code: string, transcript: string, proof: string, helloTranscript = transcript): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/i.test(proof)) return false;
  const key = await derivePairingKey(code, helloTranscript);
  return crypto.subtle.verify('HMAC', key, buffer(unhex(proof, 32)), buffer(text.encode(transcript)));
}

// --- RFC 8032 Ed25519 & RFC 7748 X25519 Cryptographic Fallback for Chromium / Electron ---
const P255 = 2n ** 255n - 19n;
const L255 = 2n ** 252n + 27742317777372353535851937790883648493n;
const d255 = (P255 - 121665n) * modInv255(121666n) % P255;
const I255 = modPow255(2n, (P255 - 1n) / 4n);
const a24_X = 121665n;

function modInv255(a: bigint, m = P255): bigint {
  let [x0, x1, y0, y1] = [1n, 0n, (a % m + m) % m, m];
  while (y0 > 1n) {
    const q = y0 / y1;
    [y0, y1] = [y1, y0 % y1];
    [x0, x1] = [x1, x0 - q * x1];
  }
  return (x0 % m + m) % m;
}

function modPow255(b: bigint, exp: bigint, m = P255): bigint {
  let res = 1n;
  b = (b % m + m) % m;
  while (exp > 0n) {
    if (exp & 1n) res = (res * b) % m;
    b = (b * b) % m;
    exp >>= 1n;
  }
  return res;
}

function recoverX255(y: bigint, sign: bigint): bigint | null {
  if (y >= P255) return null;
  const u = (y * y - 1n + P255) % P255;
  const v = (d255 * y * y + 1n) % P255;
  let x = (u * modPow255(v, P255 - 2n)) % P255;
  x = modPow255(x, (P255 + 3n) / 8n);
  if ((x * x * v - u) % P255 !== 0n) x = (x * I255) % P255;
  if ((x * x * v - u) % P255 !== 0n) return null;
  if ((x & 1n) !== sign) x = (P255 - x) % P255;
  return x;
}

interface Point255 { x: bigint; y: bigint; z: bigint; t: bigint }
const B_y = (4n * modInv255(5n)) % P255;
const B_x = recoverX255(B_y, 0n)!;
const G255: Point255 = { x: B_x, y: B_y, z: 1n, t: (B_x * B_y) % P255 };

function ptAdd255(p1: Point255, p2: Point255): Point255 {
  const A = (p1.y - p1.x + P255) * (p2.y - p2.x + P255) % P255;
  const B = (p1.y + p1.x) * (p2.y + p2.x) % P255;
  const C = 2n * p1.t * p2.t * d255 % P255;
  const D = 2n * p1.z * p2.z % P255;
  const E = (B - A + P255) % P255;
  const F = (D - C + P255) % P255;
  const G = (D + C) % P255;
  const H = (B + A) % P255;
  return { x: (E * F) % P255, y: (G * H) % P255, z: (F * G) % P255, t: (E * H) % P255 };
}

function ptMul255(k: bigint, pt = G255): Point255 {
  let r: Point255 = { x: 0n, y: 1n, z: 1n, t: 0n };
  let base = pt;
  while (k > 0n) {
    if (k & 1n) r = ptAdd255(r, base);
    base = ptAdd255(base, base);
    k >>= 1n;
  }
  return r;
}

function ptEncode255(pt: Point255): Uint8Array {
  const zInv = modInv255(pt.z);
  const x = (pt.x * zInv) % P255;
  const y = (pt.y * zInv) % P255;
  const out = new Uint8Array(32);
  let v = y;
  for (let i = 0; i < 32; i++) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  if (x & 1n) out[31] |= 0x80;
  return out;
}

function ptDecode255(buf: Uint8Array): Point255 | null {
  if (buf.length !== 32) return null;
  const copy = new Uint8Array(buf);
  const sign = BigInt((copy[31] & 0x80) >> 7);
  copy[31] &= 0x7f;
  let y = 0n;
  for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(copy[i]);
  const x = recoverX255(y, sign);
  if (x === null) return null;
  return { x, y, z: 1n, t: (x * y) % P255 };
}

function bytesToBigIntLE(buf: Uint8Array): bigint {
  let res = 0n;
  for (let i = buf.length - 1; i >= 0; i--) res = (res << 8n) | BigInt(buf[i]);
  return res;
}

function bigIntToBytesLE(val: bigint, len = 32): Uint8Array {
  const buf = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    buf[i] = Number(val & 0xffn);
    val >>= 8n;
  }
  return buf;
}

async function sha512Digest(data: Uint8Array): Promise<Uint8Array> {
  const ab = await crypto.subtle.digest('SHA-512', buffer(data));
  return new Uint8Array(ab);
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const res = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    res.set(a, offset);
    offset += a.length;
  }
  return res;
}

async function ed25519DerivePublic(seed: Uint8Array): Promise<Uint8Array> {
  const h = await sha512Digest(seed);
  h[0] &= 248; h[31] &= 127; h[31] |= 64;
  const a = bytesToBigIntLE(h.subarray(0, 32));
  return ptEncode255(ptMul255(a));
}

async function ed25519SignPure(seed: Uint8Array, msg: Uint8Array): Promise<Uint8Array> {
  const h = await sha512Digest(seed);
  h[0] &= 248; h[31] &= 127; h[31] |= 64;
  const a = bytesToBigIntLE(h.subarray(0, 32));
  const prefix = h.subarray(32, 64);
  const A = ptEncode255(ptMul255(a));
  const rBuf = await sha512Digest(concatBytes(prefix, msg));
  const r = bytesToBigIntLE(rBuf) % L255;
  const R = ptEncode255(ptMul255(r));
  const kBuf = await sha512Digest(concatBytes(R, A, msg));
  const k = bytesToBigIntLE(kBuf) % L255;
  const S = (r + k * a) % L255;
  return concatBytes(R, bigIntToBytesLE(S, 32));
}

async function ed25519VerifyPure(pub: Uint8Array, msg: Uint8Array, sig: Uint8Array): Promise<boolean> {
  if (sig.length !== 64 || pub.length !== 32) return false;
  const R_buf = sig.subarray(0, 32);
  const S_buf = sig.subarray(32, 64);
  const S = bytesToBigIntLE(S_buf);
  if (S >= L255) return false;
  const A_pt = ptDecode255(pub);
  const R_pt = ptDecode255(R_buf);
  if (!A_pt || !R_pt) return false;
  const kBuf = await sha512Digest(concatBytes(R_buf, pub, msg));
  const k = bytesToBigIntLE(kBuf) % L255;
  const lhs = ptEncode255(ptMul255(S));
  const rhs = ptEncode255(ptAdd255(R_pt, ptMul255(k, A_pt)));
  for (let i = 0; i < 32; i++) {
    if (lhs[i] !== rhs[i]) return false;
  }
  return true;
}

function x25519Pure(scalarBytes: Uint8Array, pointBytes: Uint8Array): Uint8Array {
  const k = new Uint8Array(scalarBytes);
  k[0] &= 248; k[31] &= 127; k[31] |= 64;
  let s = 0n;
  for (let i = 31; i >= 0; i--) s = (s << 8n) | BigInt(k[i]);
  const u = new Uint8Array(pointBytes);
  u[31] &= 127;
  let x_1 = 0n;
  for (let i = 31; i >= 0; i--) x_1 = (x_1 << 8n) | BigInt(u[i]);
  let x_2 = 1n, z_2 = 0n, x_3 = x_1, z_3 = 1n;
  let swap = 0n;
  for (let t = 254; t >= 0; t--) {
    const k_t = (s >> BigInt(t)) & 1n;
    swap ^= k_t;
    if (swap) {
      [x_2, x_3] = [x_3, x_2];
      [z_2, z_3] = [z_3, z_2];
    }
    swap = k_t;
    const A = (x_2 + z_2) % P255;
    const AA = (A * A) % P255;
    const B = (x_2 - z_2 + P255) % P255;
    const BB = (B * B) % P255;
    const E = (AA - BB + P255) % P255;
    const C = (x_3 + z_3) % P255;
    const D = (x_3 - z_3 + P255) % P255;
    const DA = (D * A) % P255;
    const CB = (C * B) % P255;
    x_3 = ((DA + CB) % P255 * (DA + CB) % P255) % P255;
    z_3 = (x_1 * ((DA - CB + P255) % P255 * (DA - CB + P255) % P255)) % P255;
    x_2 = (AA * BB) % P255;
    z_2 = (E * (AA + a24_X * E)) % P255;
  }
  if (swap) {
    [x_2, x_3] = [x_3, x_2];
    [z_2, z_3] = [z_3, z_2];
  }
  const res = (x_2 * modInv255(z_2)) % P255;
  const out = new Uint8Array(32);
  let v = res;
  for (let i = 0; i < 32; i++) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

async function verifySignature(publicHex: string, signature: string, transcript: string): Promise<boolean> {
  const pubBytes = unhex(publicHex, 32);
  const sigBytes = unhex(signature, 64);
  const msgBytes = text.encode(transcript);
  try {
    const key = await crypto.subtle.importKey('raw', buffer(pubBytes), 'Ed25519', false, ['verify']);
    return await crypto.subtle.verify('Ed25519', key, buffer(sigBytes), buffer(msgBytes));
  } catch {
    return ed25519VerifyPure(pubBytes, msgBytes, sigBytes);
  }
}

async function signTranscript(identity: Identity, transcript: string): Promise<string> {
  const msgBytes = text.encode(transcript);
  if (identity.privateKeyObj) {
    try {
      return hex(await crypto.subtle.sign('Ed25519', identity.privateKeyObj, buffer(msgBytes)));
    } catch {
      // Fall through if key object cannot sign
    }
  }
  if (identity.privateJwk) {
    try {
      const signing = await crypto.subtle.importKey('jwk', identity.privateJwk, 'Ed25519', false, ['sign']);
      return hex(await crypto.subtle.sign('Ed25519', signing, buffer(msgBytes)));
    } catch {
      // Fall through to pure fallback if subtle throws
    }
  }
  if (identity.privateHex) {
    const sig = await ed25519SignPure(unhex(identity.privateHex, 32), msgBytes);
    return hex(sig);
  }
  throw new Error('Identity private key is missing');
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

export interface ParsedPairingLink {
  code: string;
  sessionId?: string;
  expectedFp?: string;
}

export function parsePairingInput(raw: string): ParsedPairingLink {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('Enter the complete GB-XXXX-XXXX code from your desktop.');
  if (trimmed.includes('code=') || trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('ghostbrain://') || trimmed.startsWith('#')) {
    let querySource = trimmed;
    try {
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('ghostbrain://')) {
        const parsedUrl = new URL(trimmed);
        querySource = parsedUrl.hash ? parsedUrl.hash.replace(/^#/, '') : parsedUrl.search.replace(/^\?/, '');
      } else if (trimmed.startsWith('#') || trimmed.startsWith('?')) {
        querySource = trimmed.slice(1);
      }
    } catch {
      querySource = trimmed.replace(/^[#?]/, '');
    }
    const params = new URLSearchParams(querySource);
    const rawCode = params.get('code');
    if (!rawCode) throw new Error('QR or pairing link does not contain a valid code parameter.');
    const code = normalizePairingCode(rawCode);
    const session = params.get('session')?.trim();
    const fp = params.get('fp')?.trim();
    const sessionId = session && /^[a-zA-Z0-9_-]{1,128}$/.test(session) ? session : undefined;
    const expectedFp = fp && /^[A-Z2-7]{20}$/.test(fp) ? fp : undefined;
    return { code, sessionId, expectedFp };
  }
  return { code: normalizePairingCode(trimmed) };
}

async function loadIdbIdentity(): Promise<Identity | null> {
  if (typeof indexedDB === 'undefined') return null;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('ghostbrain_crypto_v2', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('keys')) db.createObjectStore('keys');
      };
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction('keys', 'readonly');
          const getReq = tx.objectStore('keys').get('device_identity');
          getReq.onsuccess = () => {
            db.close();
            const val = getReq.result;
            if (val && val.privateKeyObj && typeof val.publicHex === 'string' && typeof val.fingerprint === 'string') {
              resolve(val as Identity);
            } else {
              resolve(null);
            }
          };
          getReq.onerror = () => { db.close(); resolve(null); };
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

async function saveIdbIdentity(identity: Identity): Promise<boolean> {
  if (typeof indexedDB === 'undefined' || !identity.privateKeyObj) return false;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('ghostbrain_crypto_v2', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('keys')) db.createObjectStore('keys');
      };
      req.onerror = () => resolve(false);
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction('keys', 'readwrite');
          tx.objectStore('keys').put(
            { privateKeyObj: identity.privateKeyObj, publicHex: identity.publicHex, fingerprint: identity.fingerprint },
            'device_identity'
          );
          tx.oncomplete = () => { db.close(); resolve(true); };
          tx.onerror = () => { db.close(); resolve(false); };
        } catch {
          resolve(false);
        }
      };
    } catch {
      resolve(false);
    }
  });
}
function defaultRelayUrl(): string {
  const configured = (import.meta as ImportMeta & { env?: Record<string, string> }).env?.VITE_RELAY_URL;
  if (configured) return configured;
  if (typeof location !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return 'ws://localhost:8787';
  return 'wss://ghostbrain-relay.kamalmoayed.workers.dev';
}

type EphemeralExchange =
  | { type: 'subtle'; keyPair: CryptoKeyPair }
  | { type: 'pure'; privateKeyBytes: Uint8Array; publicKeyBytes: Uint8Array };

const fallbackStorage: Storage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
  clear: () => {},
  length: 0,
  key: () => null
};

export class BrowserRelayClient {
  private storage: Storage;
  private useIdb: boolean;
  private relayUrl: string;
  private sessionId: string;
  private identity: Identity | null = null;
  private pin: Pin | null = null;
  private pinKey: string;
  private socket: WebSocket | null = null;
  private listeners = new Set<() => void>();
  private snapshot: RelaySnapshot;
  private pendingCode: string | null = null;
  private expectedDesktopFp: string | null = null;
  private eph: EphemeralExchange | null = null;
  private ephHex = '';
  private helloTranscript = '';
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
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private probeTimer: ReturnType<typeof setTimeout> | null = null;
  private lastPongAt = 0;
  private retryCount = 0;
  private reconnectWanted = false;
  private connectionGeneration = 0;
  private outboxKey: string;
  private outbox: QueuedNote[] = [];
  private inFlightNoteId: string | null = null;

  constructor(options: BrowserRelayOptions = {}) {
    this.storage = options.storage || (typeof localStorage !== 'undefined' ? localStorage : fallbackStorage);
    this.useIdb = !options.storage && typeof indexedDB !== 'undefined';
    this.relayUrl = options.relayUrl || this.storage.getItem('ghostbrain_relay_url') || defaultRelayUrl();
    this.sessionId = options.sessionId || this.storage.getItem('ghostbrain_session_id') || 'default-vault-session';
    this.pinKey = `ghostbrain_remote_v2_desktop:${encodeURIComponent(this.relayUrl.replace(/\/$/, ''))}:${encodeURIComponent(this.sessionId)}`;
    this.outboxKey = `ghostbrain_remote_note_outbox:${encodeURIComponent(this.sessionId)}`;
    this.outbox = this.loadOutbox();
    const storedPin = this.storage.getItem(this.pinKey);
    if (storedPin) { try { const pin = JSON.parse(storedPin); unhex(pin.identityPub, 32); if (!/^[A-Z2-7]{20}$/.test(pin.fingerprint)) throw new Error('Invalid pinned fingerprint'); this.pin = pin; } catch { this.storage.removeItem(this.pinKey); } }
    this.snapshot = {
      status: 'disconnected',
      error: null,
      paired: Boolean(this.pin),
      revoked: false,
      timeline: [],
      telemetry: null,
      isStreaming: false,
      queuedNotes: [...this.outbox]
    };
    this.bindLifecycleProbes();
  }
  private loadOutbox(): QueuedNote[] {
    try {
      const raw = this.storage.getItem(this.outboxKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item): item is QueuedNote =>
          item &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.body === 'string' &&
          typeof item.payload === 'string' &&
          Number.isFinite(item.createdAt)
      );
    } catch {
      return [];
    }
  }
  private persistOutbox(): void {
    try {
      if (this.outbox.length === 0) {
        this.storage.removeItem(this.outboxKey);
      } else {
        this.storage.setItem(this.outboxKey, JSON.stringify(this.outbox));
      }
    } catch {}
    this.update({ queuedNotes: [...this.outbox] });
  }
  private bindLifecycleProbes(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const onProbe = () => this.probeConnection();
    const onVisible = () => {
      if (document.visibilityState === 'visible') this.probeConnection();
    };
    window.addEventListener('pageshow', onProbe);
    document.addEventListener('visibilitychange', onVisible);
  }
  private startHeartbeat(ws: WebSocket, generation: number): void {
    this.stopHeartbeat();
    this.lastPongAt = Date.now();
    this.pingTimer = setInterval(() => {
      if (ws !== this.socket || generation !== this.connectionGeneration || ws.readyState !== WebSocket.OPEN) {
        this.stopHeartbeat();
        return;
      }
      if (Date.now() - this.lastPongAt > 60_000) {
        this.reconnectStaleSocket(ws, generation);
        return;
      }
      try {
        ws.send('PING');
      } catch {
        this.reconnectStaleSocket(ws, generation);
      }
    }, 25_000);
  }
  private stopHeartbeat(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.probeTimer) {
      clearTimeout(this.probeTimer);
      this.probeTimer = null;
    }
  }
  private reconnectStaleSocket(ws: WebSocket, generation: number): void {
    if (ws !== this.socket || generation !== this.connectionGeneration) return;
    this.stopHeartbeat();
    this.socket = null;
    this.c2s = null;
    this.s2c = null;
    try { ws.close(1000, 'Stale socket detected by heartbeat probe'); } catch {}
    this.update({ status: 'disconnected', isStreaming: false });
    this.rejectPending(new Error('Connection interrupted; reconnecting…'));
    if (this.pin && !this.pendingCode && !this.snapshot.revoked) {
      this.reconnectWanted = true;
      void this.connect().catch(() => {});
    }
  }
  probeConnection = (): void => {
    if (!this.pin || this.snapshot.revoked || this.pendingCode) return;
    const ws = this.socket;
    const generation = this.connectionGeneration;
    if (this.snapshot.status === 'connected' && ws) {
      if (ws.readyState !== WebSocket.OPEN || Date.now() - this.lastPongAt > 45_000) {
        this.reconnectStaleSocket(ws, generation);
        return;
      }
      if (this.probeTimer) return;
      const probeStart = Date.now();
      try {
        ws.send('PING');
      } catch {
        this.reconnectStaleSocket(ws, generation);
        return;
      }
      if (this.probeTimer) clearTimeout(this.probeTimer);
      this.probeTimer = setTimeout(() => {
        this.probeTimer = null;
        if (ws === this.socket && generation === this.connectionGeneration && this.lastPongAt < probeStart) {
          this.reconnectStaleSocket(ws, generation);
        }
      }, 6_000);
      return;
    }
    const recoverableError =
      this.snapshot.status === 'error' &&
      /no authenticated session|closed|unreachable|timed out|interrupted/i.test(this.snapshot.error || '');
    if (this.snapshot.status === 'disconnected' || recoverableError) {
      this.reconnectWanted = true;
      void this.connect().catch(() => {});
    }
  };
  getSnapshot = (): RelaySnapshot => this.snapshot;
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  private update(patch: Partial<RelaySnapshot>): void { this.snapshot = { ...this.snapshot, ...patch }; for (const listener of this.listeners) listener(); }
  private async getIdentity(): Promise<Identity> {
    if (this.identity) return this.identity;
    if (!crypto?.subtle) throw new Error('Secure WebCrypto is unavailable. Use HTTPS or localhost.');
    if (this.useIdb) {
      const idbIdentity = await loadIdbIdentity();
      if (idbIdentity && await digest(idbIdentity.publicHex) === idbIdentity.fingerprint) {
        this.identity = idbIdentity;
        return idbIdentity;
      }
    }
    const stored = this.storage.getItem('ghostbrain_remote_v2_identity');
    if (stored) {
      const identity: Identity = JSON.parse(stored);
      if ((identity.privateJwk || identity.privateHex) && await digest(identity.publicHex) === identity.fingerprint) {
        this.identity = identity;
        return identity;
      }
    }
    try {
      const keys = await crypto.subtle.generateKey('Ed25519', !this.useIdb, ['sign', 'verify']) as CryptoKeyPair;
      const publicHex = hex(await crypto.subtle.exportKey('raw', keys.publicKey));
      const fingerprint = await digest(publicHex);
      if (this.useIdb) {
        const candidate: Identity = { privateKeyObj: keys.privateKey, publicHex, fingerprint };
        if (await saveIdbIdentity(candidate)) {
          this.identity = candidate;
          this.storage.setItem('ghostbrain_remote_v2_identity', JSON.stringify({ publicHex, fingerprint }));
          return this.identity;
        }
      }
      const extractableKeys = this.useIdb
        ? (await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']) as CryptoKeyPair)
        : keys;
      const extPubHex = this.useIdb ? hex(await crypto.subtle.exportKey('raw', extractableKeys.publicKey)) : publicHex;
      this.identity = {
        privateJwk: await crypto.subtle.exportKey('jwk', extractableKeys.privateKey),
        publicHex: extPubHex,
        fingerprint: await digest(extPubHex)
      };
    } catch {
      // Fallback for Chromium / Electron environments lacking native SubtleCrypto Ed25519
      const seed = crypto.getRandomValues(new Uint8Array(32));
      const pub = await ed25519DerivePublic(seed);
      const publicHex = hex(pub);
      this.identity = { privateHex: hex(seed), publicHex, fingerprint: await digest(publicHex) };
    }
    this.storage.setItem('ghostbrain_remote_v2_identity', JSON.stringify(this.identity)); return this.identity;
  }
  async pair(codeOrLink: string, options?: { sessionId?: string; expectedFp?: string }): Promise<void> {
    const parsed = parsePairingInput(codeOrLink);
    let targetSession = options?.sessionId || parsed.sessionId;
    let targetFp = options?.expectedFp || parsed.expectedFp || null;

    if (!targetSession) {
      const normalizedCode = parsed.code.trim().toUpperCase();
      const codeHash = await sha256Hex(normalizedCode);
      const httpBase = this.relayUrl.replace(/^ws(s?):\/\//i, 'http$1://').replace(/\/+$/, '');
      let res: Response;
      try {
        res = await fetch(`${httpBase}/pair/resolve?codeHash=${encodeURIComponent(codeHash)}`, {
          method: 'GET',
          cache: 'no-store'
        });
      } catch {
        throw new Error('Could not reach the GhostBrain relay to look up that pairing code. Check your internet connection and retry.');
      }
      if (res.status === 404) {
        const expiredErr = new Error('That pairing code has expired or was not found. Create a new invitation on your PC.') as Error & { code?: string };
        expiredErr.code = 'REMOTE_PAIRING_EXPIRED';
        throw expiredErr;
      }
      if (!res.ok) {
        throw new Error('Could not resolve that pairing code right now. Please try again or scan the QR code.');
      }
      const data = await res.json() as { ok?: boolean; sessionId?: string; desktopFp?: string };
      if (!data?.ok || typeof data.sessionId !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(data.sessionId)) {
        const expiredErr = new Error('That pairing code has expired or was not found. Create a new invitation on your PC.') as Error & { code?: string };
        expiredErr.code = 'REMOTE_PAIRING_EXPIRED';
        throw expiredErr;
      }
      targetSession = data.sessionId;
      if (!targetFp && typeof data.desktopFp === 'string' && /^[A-Z2-7]{20}$/.test(data.desktopFp)) {
        targetFp = data.desktopFp;
      }
    }

    this.disconnect();
    if (targetSession && targetSession !== this.sessionId) {
      this.sessionId = targetSession;
      try { this.storage.setItem('ghostbrain_session_id', targetSession); } catch {}
      this.pinKey = `ghostbrain_remote_v2_desktop:${encodeURIComponent(this.relayUrl.replace(/\/$/, ''))}:${encodeURIComponent(this.sessionId)}`;
      this.outboxKey = `ghostbrain_remote_note_outbox:${encodeURIComponent(this.sessionId)}`;
      this.outbox = this.loadOutbox();
      this.inFlightNoteId = null;
    }
    this.pendingCode = parsed.code;
    this.expectedDesktopFp = targetFp;
    this.update({ timeline: [], telemetry: null, revoked: false, queuedNotes: [...this.outbox] });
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
    try {
      const kp = await crypto.subtle.generateKey('X25519', true, ['deriveBits']) as CryptoKeyPair;
      this.eph = { type: 'subtle', keyPair: kp };
      this.ephHex = hex(await crypto.subtle.exportKey('raw', kp.publicKey));
    } catch {
      const priv = crypto.getRandomValues(new Uint8Array(32));
      const base = new Uint8Array(32); base[0] = 9;
      const pub = x25519Pure(priv, base);
      this.eph = { type: 'pure', privateKeyBytes: priv, publicKeyBytes: pub };
      this.ephHex = hex(pub);
    }
    this.helloTranscript = `GB2_HELLO|${this.sessionId}|${identity.fingerprint}|${identity.publicHex}|${this.ephHex}`;
    const transcript = this.helloTranscript;
    const sig = await signTranscript(identity, transcript);
    const payload = {
      version: 2, fingerprint: identity.fingerprint, identityPub: identity.publicHex, ephPub: this.ephHex,
      sig,
      ...(this.pendingCode ? { pairingProof: await computePairingProof(this.pendingCode, transcript, transcript) } : {}),
      clientName: 'GhostBrain Web Remote'
    };
    if (generation !== this.connectionGeneration) return;
    const base = new URL(this.relayUrl); if (!['ws:', 'wss:'].includes(base.protocol)) throw new Error('Relay URL must use ws:// or wss://');
    if (typeof location !== 'undefined' && location.protocol === 'https:' && base.protocol !== 'wss:') throw new Error('HTTPS remote pages require a secure wss:// relay');
    base.pathname = `${base.pathname.replace(/\/$/, '')}/session/${encodeURIComponent(this.sessionId)}`;
    base.search = new URLSearchParams({ role: 'mobile', fingerprint: identity.fingerprint }).toString();
    const ws = new WebSocket(base.toString()); this.socket = ws; this.c2s = null; this.s2c = null; this.sendCounter = 0; this.receiveCounter = 0; this.inbound = Promise.resolve(); this.outbound = Promise.resolve();
    ws.onopen = () => { if (ws !== this.socket) return; this.startHeartbeat(ws, generation); this.update({ status: 'handshaking' }); ws.send(JSON.stringify({ type: 'HELLO', sessionId: this.sessionId, from: identity.fingerprint, to: this.pendingCode ? 'desktop' : this.pin!.fingerprint, payload })); };
    ws.onmessage = event => {
      if (ws !== this.socket) return;
      this.lastPongAt = Date.now();
      const raw = String(event.data);
      if (raw === 'PONG') return;
      this.inbound = this.inbound.then(async () => { if (ws === this.socket) await this.receive(JSON.parse(raw), generation); }).catch(error => { if (ws === this.socket) this.fail(error); });
    };
    ws.onerror = () => { if (ws === this.socket) this.fail(new Error(`WebSocket relay unreachable: ${this.relayUrl}`)); };
    ws.onclose = () => {
      if (ws !== this.socket) return; this.stopHeartbeat(); this.socket = null; this.c2s = null; this.s2c = null; this.inFlightNoteId = null;
      if (this.snapshot.status !== 'error') this.update({ status: 'disconnected', isStreaming: false });
      this.rejectPending(new Error('Relay connection closed before synchronization completed.'));
      if (this.reconnectWanted && this.pin && !this.pendingCode && !this.snapshot.revoked) this.scheduleReconnect();
    };
  }
  private rejectPending(error: Error): void { if (this.deadline) clearTimeout(this.deadline); this.deadline = null; this.rejectConnection?.(error); this.resolveConnection = null; this.rejectConnection = null; this.connection = null; }
  private fail(error: unknown): void {
    this.stopHeartbeat();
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
      if (this.pendingCode) {
        if (this.expectedDesktopFp && payload.fingerprint !== this.expectedDesktopFp) {
          throw new Error('Desktop identity fingerprint does not match the scanned QR invitation');
        }
        if (!await verifyPairingProof(this.pendingCode, transcript, payload.pairingProof, this.helloTranscript || transcript)) {
          throw new Error('Desktop pairing proof does not match the entered code');
        }
        this.expectedDesktopFp = null;
      } else if (!this.pin || this.pin.fingerprint !== payload.fingerprint || this.pin.identityPub !== payload.identityPub) {
        throw new Error('Desktop pinned identity changed. Pair again explicitly.');
      }

      let shared: ArrayBuffer;
      const peerBytes = unhex(payload.ephPub, 32);
      if (ephemeral.type === 'subtle') {
        try {
          const peer = await crypto.subtle.importKey('raw', buffer(peerBytes), 'X25519', false, []);
          shared = await crypto.subtle.deriveBits({ name: 'X25519', public: peer }, ephemeral.keyPair.privateKey, 256);
        } catch {
          const privBytes = new Uint8Array(await crypto.subtle.exportKey('raw', ephemeral.keyPair.privateKey));
          shared = buffer(x25519Pure(privBytes, peerBytes));
        }
      } else {
        shared = buffer(x25519Pure(ephemeral.privateKeyBytes, peerBytes));
      }

      const material = await crypto.subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
      const salt = text.encode(`${this.identity!.fingerprint}:${payload.fingerprint}:${this.sessionId}`);
      const derive = (info: string) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: buffer(salt), info: buffer(text.encode(info)) }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      const c2s = await derive('ghostbrain/v1/client-to-server'); const s2c = await derive('ghostbrain/v1/server-to-client');
      if (generation !== this.connectionGeneration) return;
      this.c2s = c2s; this.s2c = s2c;
      this.pin = { fingerprint: payload.fingerprint, identityPub: payload.identityPub };
      this.storage.setItem(this.pinKey, JSON.stringify(this.pin)); this.update({ paired: true }); return;
    }
    if (msg.type === 'SYNC_INIT') throw new Error('Unauthenticated or plaintext application frame rejected');
    if (msg.type !== 'DATA' || !this.s2c || msg.from !== this.pin?.fingerprint) throw new Error('Unauthenticated or plaintext application frame rejected');
    const envelope: Envelope = msg.payload;
    if (! envelope || typeof envelope.iv !== 'string' || typeof envelope.ciphertext !== 'string' || typeof envelope.tag !== 'string' || !Number.isSafeInteger(envelope.counter)) {
      throw new Error('Malformed encrypted frame');
    }
    const wireIv = unhex(envelope.iv, 12);
    const ciphertext = unhex(envelope.ciphertext); const tag = unhex(envelope.tag, 16); const authenticated = new Uint8Array(ciphertext.length + tag.length); authenticated.set(ciphertext); authenticated.set(tag, ciphertext.length);
    const cleartext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buffer(wireIv), tagLength: 128 }, this.s2c, buffer(authenticated));
    if (envelope.iv.toLowerCase() !== hex(nonce(envelope.counter, 's2c')).toLowerCase() || envelope.counter <= this.receiveCounter || (msg.ctr !== undefined && msg.ctr !== envelope.counter)) {
      throw new Error('Invalid or replayed encrypted frame');
    }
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
      this.pendingCode = null; this.retryCount = 0; this.inFlightNoteId = null;
      if (this.deadline) clearTimeout(this.deadline); this.deadline = null;
      const streaming = [...messages.values()].some(message => message.streaming);
      this.update({ timeline: [...messages.values()].sort((a, b) => a.createdAt - b.createdAt), telemetry: data.telemetry || null, status: 'connected', error: null, paired: true, revoked: false, isStreaming: streaming });
      this.resolveConnection?.(); this.resolveConnection = null; this.rejectConnection = null; this.connection = null;
      if (!streaming && this.outbox.length > 0) void this.flushOutbox();
      return;
    }
    if (data.type === 'SYNC_MESSAGE') { this.upsert(data.message); return; }
    if (data.type === 'TELEMETRY') { this.update({ telemetry: data.telemetry }); return; }
    if (data.type === 'CLEAR_TIMELINE') { this.update({ timeline: [], isStreaming: false }); return; }
    if (data.type === 'ERROR') {
      if (data.code === 'REVOKED' || /revoked/i.test(data.error || '')) { this.forgetPairing(); this.update({ status: 'error', revoked: true, error: data.error || 'Desktop revoked this device' }); return; }
      this.inFlightNoteId = null;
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
      this.update({ isStreaming: data.type !== 'DONE' });
      if (data.type === 'DONE') {
        if (this.inFlightNoteId && (id === `ast_${this.inFlightNoteId}` || data.streamId === this.inFlightNoteId)) {
          const completedId = this.inFlightNoteId;
          this.inFlightNoteId = null;
          this.outbox = this.outbox.filter(note => note.id !== completedId);
          this.persistOutbox();
        }
        if (this.outbox.length > 0 && !this.snapshot.isStreaming) {
          void this.flushOutbox();
        }
      }
      return;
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
  async sendQuery(query: string, requestId?: string): Promise<void> {
    if (!query.trim()) return;
    if (this.snapshot.isStreaming) throw new Error('Wait for the current response to finish');
    await this.send({ type: 'QUERY', requestId: requestId || crypto.randomUUID(), query: query.trim(), conversationId: 'default' });
    this.update({ isStreaming: true, error: null });
  }
  async sendOrQueueNote(title: string, body: string, payload: string): Promise<'sent' | 'queued'> {
    const cleanBody = body.trim();
    if (!cleanBody) throw new Error('Enter note text before sending.');
    const id = crypto.randomUUID();
    if (this.snapshot.status === 'connected' && !this.snapshot.isStreaming && this.outbox.length === 0) {
      try {
        await this.sendQuery(payload, id);
        return 'sent';
      } catch {
        // Fall through to persistent offline outbox on transport drop
      }
    }
    const note: QueuedNote = {
      id,
      title: title.trim() || 'Quick Note',
      body: cleanBody,
      payload,
      createdAt: Date.now()
    };
    this.outbox = [...this.outbox, note];
    this.persistOutbox();
    return 'queued';
  }
  removeQueuedNote = (id: string): void => {
    if (this.inFlightNoteId === id) this.inFlightNoteId = null;
    this.outbox = this.outbox.filter(note => note.id !== id);
    this.persistOutbox();
  };
  private async flushOutbox(): Promise<void> {
    if (this.inFlightNoteId || this.outbox.length === 0) return;
    if (this.snapshot.status !== 'connected' || this.snapshot.isStreaming) return;
    const next = this.outbox[0];
    this.inFlightNoteId = next.id;
    try {
      await this.sendQuery(next.payload, next.id);
    } catch {
      this.inFlightNoteId = null;
    }
  }
  async clearTimeline(): Promise<void> { await this.send({ type: 'CLEAR_TIMELINE', conversationId: 'default' }); }
  disconnect = (): void => {
    this.connectionGeneration++;
    this.stopHeartbeat();
    this.reconnectWanted = false; if (this.retry) clearTimeout(this.retry); this.retry = null;
    this.inFlightNoteId = null;
    const socket = this.socket; this.socket = null; socket?.close(1000, 'User disconnect');
    this.c2s = null; this.s2c = null; this.rejectPending(new Error('Connection canceled'));
    this.update({ status: 'disconnected', isStreaming: false });
  };
  forgetPairing = (): void => {
    this.disconnect();
    this.pin = null;
    this.pendingCode = null;
    this.outbox = [];
    this.inFlightNoteId = null;
    this.storage.removeItem(this.pinKey);
    this.storage.removeItem(this.outboxKey);
    this.storage.removeItem('ghostbrain_paired_token');
    this.storage.removeItem('ghostbrain_pairing_code');
    this.update({ paired: false, revoked: false, timeline: [], telemetry: null, error: null, queuedNotes: [] });
  };
}

export const relayClient = new BrowserRelayClient();
