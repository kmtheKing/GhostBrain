import type { RelayWireMessage, RelayRole } from '@ghostbrain/shared-types';

export interface Env {
  ENVIRONMENT: string;
  MAX_CLIENTS_PER_SESSION?: number;
  RELAY_SESSION: {
    idFromName(name: string): any;
    get(id: any): { fetch(request: Request): Promise<Response> };
  };
  ghostbrain_relay_db?: any;
}

const ALLOWED_PAIR_ORIGINS = new Set([
  'https://ghostbrain.kamalmoayed.workers.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);

function buildPairCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
    Vary: 'Origin'
  };
  if (ALLOWED_PAIR_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function jsonWithCors(request: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...buildPairCorsHeaders(request)
    }
  });
}

const MAX_PAIR_BODY_BYTES = 1024;
const PAIR_RATE_LIMIT_MAX = 10;
const PAIR_RATE_LIMIT_WINDOW_MS = 60_000;

async function readBoundedText(request: Request, maxBytes: number): Promise<string | null> {
  const clHeader = request.headers.get('Content-Length');
  if (clHeader !== null) {
    const cl = Number(clHeader);
    if (!Number.isFinite(cl) || cl < 0 || cl > maxBytes) {
      return null;
    }
  }
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          return null;
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

/**
 * SQLite-backed Durable Object managing single-user Zero-Knowledge E2E relay room.
 * Utilizes the Cloudflare WebSocket Hibernation API for 0 GB-s duration cost while idle.
 */
export class RelaySessionDO {
  ctx: any;
  env: Env;
  private connectedPeers: Map<any, { role: RelayRole; fingerprint: string }>;
  private pairingFailureCounts: Map<string, number>;
  private pairingDirectoryFallback: Map<string, { sessionId: string; desktopFp: string; expiresAt: number }>;
  private rateLimitFallback: Map<string, number[]>;

  constructor(ctx: any, env: Env) {
    this.ctx = ctx;
    this.env = env;
    this.connectedPeers = new Map();
    this.pairingFailureCounts = new Map();
    this.pairingDirectoryFallback = new Map();
    this.rateLimitFallback = new Map();

    // $0-cost hibernation keepalive: Cloudflare edge answers literal 'PING' with 'PONG' without waking the DO
    const PairCtor = (globalThis as any).WebSocketRequestResponsePair;
    if (typeof this.ctx?.setWebSocketAutoResponse === 'function' && typeof PairCtor === 'function') {
      this.ctx.setWebSocketAutoResponse(new PairCtor('PING', 'PONG'));
    }

    // Initialize SQLite table if running on SQLite-backed Durable Objects
    if (this.ctx?.storage?.sql) {
      try {
        this.ctx.storage.sql.exec(`
          CREATE TABLE IF NOT EXISTS relay_peers (
            fingerprint TEXT PRIMARY KEY,
            role TEXT NOT NULL,
            connected_at INTEGER NOT NULL
          );
        `);
      } catch (err) {
        console.warn('[RelaySessionDO] SQLite init notice:', err);
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Zero-knowledge pairing directory endpoints (only codeHash is ever sent, never plaintext code)
    if (url.pathname === '/pair/register' || url.pathname === '/pair/resolve') {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: buildPairCorsHeaders(request) });
      }
      if (url.pathname === '/pair/register' && request.method === 'POST') {
        return this.handlePairRegister(request);
      }
      if (url.pathname === '/pair/resolve' && request.method === 'GET') {
        return this.handlePairResolve(request, url);
      }
      return jsonWithCors(request, { ok: false, error: 'Method not allowed' }, 405);
    }

    const upgradeHeader = request.headers.get('Upgrade');
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
      return new Response(
        JSON.stringify({
          error: 'Expected WebSocket Upgrade header',
          service: 'ghostbrain-relay-do'
        }),
        { status: 426, headers: { 'Content-Type': 'application/json' } }
      );
    }
    const rawRole = url.searchParams.get('role') || 'mobile';
    if (rawRole !== 'desktop' && rawRole !== 'mobile') {
      return new Response(JSON.stringify({ error: 'Invalid relay role parameter' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    const role = rawRole as RelayRole;
    const fingerprint = url.searchParams.get('fingerprint') || `anon_${Date.now()}`;
    if (!/^[A-Za-z0-9_-]{8,128}$/.test(fingerprint)) {
      return new Response(JSON.stringify({ error: 'Invalid device fingerprint format' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const maxClients = Number(this.env?.MAX_CLIENTS_PER_SESSION) || 5;
    const activeSockets =
      typeof this.ctx?.getWebSockets === 'function'
        ? this.ctx.getWebSockets()
        : Array.from(this.connectedPeers.keys());
    const sameFpSockets =
      typeof this.ctx?.getWebSockets === 'function'
        ? this.ctx.getWebSockets(`fp:${fingerprint}`)
        : Array.from(this.connectedPeers.entries())
            .filter(([, meta]) => meta.fingerprint === fingerprint)
            .map(([ws]) => ws);

    if (activeSockets.length - sameFpSockets.length >= maxClients) {
      return new Response(
        JSON.stringify({ error: `Relay session capacity reached (max ${maxClients} peers)` }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      );
    }

    for (const stale of sameFpSockets) {
      this.connectedPeers.delete(stale);
      try {
        stale.close(1000, 'Superseded by newer connection from same device fingerprint');
      } catch {}
    }

    // WebSocketPair is standard in Cloudflare Workers and Node test shims
    // @ts-ignore
    const pair = typeof WebSocketPair !== 'undefined' ? new WebSocketPair() : null;
    if (!pair) {
      return new Response('WebSocketPair unavailable in current environment', { status: 500 });
    }
    const [client, server] = [pair[0] || pair.client, pair[1] || pair.server];

    // Mandatory Cloudflare WebSocket Hibernation API
    // Tags allow zero-cost socket indexing and instant lookup
    const tags = [role, `fp:${fingerprint}`];
    if (typeof this.ctx.acceptWebSocket === 'function') {
      this.ctx.acceptWebSocket(server, tags);
    }

    const meta: { role: RelayRole; fingerprint: string } = { role, fingerprint };
    if (typeof server.serializeAttachment === 'function') {
      server.serializeAttachment(meta);
    }
    this.connectedPeers.set(server, meta);

    // Notify other connected peers that this device is online
    this.broadcastPeerStatus(server, fingerprint, role, 'online');

    return new Response(null, {
      status: 101,
      // @ts-ignore
      webSocket: client
    });
  }

  /**
   * Cloudflare Hibernation API: called when a WebSocket message is received.
   * Zero-Knowledge Guarantee: The payload is opaque ciphertext. Cloudflare never
   * inspects or decrypts application payloads.
   */
  async webSocketMessage(ws: any, message: string | ArrayBuffer): Promise<void> {
    const raw = typeof message === 'string' ? message : new TextDecoder().decode(message);
    if (raw === 'PING') {
      ws.send('PONG');
      return;
    }
    if (raw.length > 8 * 1024 * 1024) {
      ws.send(JSON.stringify({ type: 'ERROR', error: 'Relay frame exceeds maximum allowed size' }));
      return;
    }
    let msg: RelayWireMessage;

    try {
      msg = JSON.parse(raw);
    } catch {
      ws.send(JSON.stringify({ type: 'ERROR', error: 'Malformed JSON wire frame' }));
      return;
    }

    // Fast-path JSON keepalive for older clients
    if (msg.type === 'PING') {
      ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
      return;
    }

    // Enforce sender authentication against the socket's bound identity
    const sender = this.getPeerMeta(ws);
    if (!sender) {
      ws.send(JSON.stringify({ type: 'ERROR', error: 'Unauthenticated relay socket' }));
      return;
    }
    if (!msg.from || msg.from !== sender.fingerprint) {
      ws.send(
        JSON.stringify({
          type: 'ERROR',
          sessionId: msg.sessionId,
          from: 'relay-do',
          to: sender.fingerprint,
          error: 'Sender fingerprint mismatch'
        })
      );
      return;
    }
    if (msg.type === 'PEER_STATUS') {
      ws.send(
        JSON.stringify({
          type: 'ERROR',
          sessionId: msg.sessionId,
          from: 'relay-do',
          to: sender.fingerprint,
          error: 'Clients cannot emit PEER_STATUS frames'
        })
      );
      return;
    }

    // Persistent 3-strike pairing lockout inside RelaySessionDO room
    if (msg.type === 'HELLO') {
      const failures = await this.getPairingFailures(sender.fingerprint);
      if (failures >= 3) {
        ws.send(
          JSON.stringify({
            type: 'ERROR',
            sessionId: msg.sessionId,
            from: 'relay-do',
            to: sender.fingerprint,
            error: 'Pairing locked out after 3 failed attempts in this relay session'
          })
        );
        return;
      }
    } else if (
      sender.role === 'desktop' &&
      msg.type === 'ERROR' &&
      msg.to &&
      typeof msg.error === 'string' &&
      /pairing/i.test(msg.error)
    ) {
      const prev = await this.getPairingFailures(msg.to);
      await this.setPairingFailures(msg.to, prev + 1);
    } else if (sender.role === 'desktop' && msg.type === 'HELLO_ACK' && msg.to) {
      await this.clearPairingFailures(msg.to);
    }

    // Determine target peers
    const targets = this.findTargetSockets(ws, msg.to);

    if (targets.length === 0) {
      // Peer not found / offline
      ws.send(
        JSON.stringify({
          type: 'ERROR',
          sessionId: msg.sessionId,
          from: 'relay-do',
          to: sender.fingerprint,
          error: `Target peer '${msg.to}' is offline or disconnected`
        })
      );
      return;
    }

    // Forward unmodified Zero-Knowledge frame to target recipient(s)
    for (const targetWs of targets) {
      try {
        targetWs.send(raw);
      } catch (err) {
        console.error('[RelaySessionDO] Forward error:', err);
      }
    }
  }

  /**
   * Cloudflare Hibernation API: called when a WebSocket connection closes.
   */
  async webSocketClose(ws: any, code: number, reason: string, wasClean: boolean): Promise<void> {
    const peer = this.getPeerMeta(ws);
    this.connectedPeers.delete(ws);

    if (peer) {
      this.broadcastPeerStatus(ws, peer.fingerprint, peer.role, 'offline');
    }
  }

  /**
   * Cloudflare Hibernation API: called on unexpected socket errors.
   */
  async webSocketError(ws: any, error: unknown): Promise<void> {
    console.error('[RelaySessionDO] WebSocket error:', error);
    this.connectedPeers.delete(ws);
    try {
      ws.close(1011, 'Relay error');
    } catch {
      // Ignore cleanup error
    }
  }

  private getPeerMeta(ws: any): { role: RelayRole; fingerprint: string } | null {
    const cached = this.connectedPeers.get(ws);
    if (cached) return cached;

    if (typeof ws?.deserializeAttachment === 'function') {
      try {
        const attached = ws.deserializeAttachment();
        if (
          attached &&
          (attached.role === 'desktop' || attached.role === 'mobile') &&
          typeof attached.fingerprint === 'string' &&
          attached.fingerprint.length > 0
        ) {
          const meta: { role: RelayRole; fingerprint: string } = {
            role: attached.role,
            fingerprint: attached.fingerprint
          };
          this.connectedPeers.set(ws, meta);
          return meta;
        }
      } catch {
        // Ignore malformed attachment and fall back to immutable acceptWebSocket tags
      }
    }

    const tags =
      typeof this.ctx?.getTags === 'function'
        ? this.ctx.getTags(ws)
        : Array.isArray(ws?.tags)
          ? ws.tags
          : null;
    if (Array.isArray(tags)) {
      const role = tags.find((t: unknown) => t === 'desktop' || t === 'mobile') as RelayRole | undefined;
      const fpTag = tags.find((t: unknown) => typeof t === 'string' && t.startsWith('fp:')) as string | undefined;
      if (role && fpTag && fpTag.length > 3) {
        const meta: { role: RelayRole; fingerprint: string } = {
          role,
          fingerprint: fpTag.slice(3)
        };
        this.connectedPeers.set(ws, meta);
        return meta;
      }
    }

    return null;
  }

  private async getPairingFailures(fingerprint: string): Promise<number> {
    if (typeof this.ctx?.storage?.get === 'function') {
      const stored = await this.ctx.storage.get(`pairing_fail:${fingerprint}`);
      return typeof stored === 'number' && Number.isFinite(stored) ? stored : 0;
    }
    return this.pairingFailureCounts.get(fingerprint) || 0;
  }

  private async setPairingFailures(fingerprint: string, count: number): Promise<void> {
    this.pairingFailureCounts.set(fingerprint, count);
    if (typeof this.ctx?.storage?.put === 'function') {
      await this.ctx.storage.put(`pairing_fail:${fingerprint}`, count);
    }
  }

  private async scheduleAlarmAt(timestampMs: number): Promise<void> {
    if (typeof this.ctx?.storage?.setAlarm !== 'function') return;
    const current =
      typeof this.ctx?.storage?.getAlarm === 'function'
        ? await this.ctx.storage.getAlarm()
        : null;
    if (!current || timestampMs < current) {
      await this.ctx.storage.setAlarm(timestampMs);
    }
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    let earliestFuture: number | null = null;

    if (typeof this.ctx?.storage?.list === 'function' && typeof this.ctx?.storage?.delete === 'function') {
      const pairEntries = (await this.ctx.storage.list({ prefix: 'pair:' })) as Map<string, any>;
      for (const [key, entry] of pairEntries.entries()) {
        if (!entry || typeof entry.expiresAt !== 'number' || now >= entry.expiresAt) {
          await this.ctx.storage.delete(key);
        } else if (earliestFuture === null || entry.expiresAt < earliestFuture) {
          earliestFuture = entry.expiresAt;
        }
      }

      const rlEntries = (await this.ctx.storage.list({ prefix: 'rl:' })) as Map<string, any>;
      for (const [key, timestamps] of rlEntries.entries()) {
        const recent = Array.isArray(timestamps)
          ? timestamps.filter((t) => typeof t === 'number' && now - t < PAIR_RATE_LIMIT_WINDOW_MS)
          : [];
        if (recent.length === 0) {
          await this.ctx.storage.delete(key);
        } else {
          if (typeof this.ctx?.storage?.put === 'function' && recent.length !== timestamps.length) {
            await this.ctx.storage.put(key, recent);
          }
          const expiresAt = recent[0] + PAIR_RATE_LIMIT_WINDOW_MS;
          if (earliestFuture === null || expiresAt < earliestFuture) {
            earliestFuture = expiresAt;
          }
        }
      }
    }

    for (const [key, entry] of this.pairingDirectoryFallback.entries()) {
      if (now >= entry.expiresAt) {
        this.pairingDirectoryFallback.delete(key);
      } else if (earliestFuture === null || entry.expiresAt < earliestFuture) {
        earliestFuture = entry.expiresAt;
      }
    }
    for (const [key, timestamps] of this.rateLimitFallback.entries()) {
      const recent = timestamps.filter((t) => now - t < PAIR_RATE_LIMIT_WINDOW_MS);
      if (recent.length === 0) {
        this.rateLimitFallback.delete(key);
      } else {
        this.rateLimitFallback.set(key, recent);
      }
    }

    if (earliestFuture !== null) {
      await this.scheduleAlarmAt(Math.max(now + 1000, earliestFuture + 1000));
    }
  }

  private async checkPairRateLimit(request: Request, bucket: 'register' | 'resolve'): Promise<Response | null> {
    const ip = request.headers.get('CF-Connecting-IP')?.trim() || 'unknown';
    const key = `rl:${bucket}:${ip}`;
    const now = Date.now();
    const stored =
      typeof this.ctx?.storage?.get === 'function'
        ? await this.ctx.storage.get(key)
        : this.rateLimitFallback.get(key);
    const recent = (Array.isArray(stored) ? stored : []).filter(
      (t): t is number => typeof t === 'number' && now - t < PAIR_RATE_LIMIT_WINDOW_MS
    );

    if (recent.length >= PAIR_RATE_LIMIT_MAX) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((recent[0] + PAIR_RATE_LIMIT_WINDOW_MS - now) / 1000)
      );
      return new Response(
        JSON.stringify({ ok: false, error: 'Too many pairing requests. Please try again shortly.' }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(retryAfterSec),
            ...buildPairCorsHeaders(request)
          }
        }
      );
    }

    recent.push(now);
    if (typeof this.ctx?.storage?.put === 'function') {
      await this.ctx.storage.put(key, recent);
    } else {
      this.rateLimitFallback.set(key, recent);
    }
    await this.scheduleAlarmAt(now + PAIR_RATE_LIMIT_WINDOW_MS + 1000);
    return null;
  }

  private async handlePairRegister(request: Request): Promise<Response> {
    const limited = await this.checkPairRateLimit(request, 'register');
    if (limited) return limited;

    const rawBody = await readBoundedText(request, MAX_PAIR_BODY_BYTES);
    if (rawBody === null) {
      return jsonWithCors(
        request,
        { ok: false, error: `Payload too large (max ${MAX_PAIR_BODY_BYTES} bytes)` },
        413
      );
    }

    let body: any;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return jsonWithCors(request, { ok: false, error: 'Invalid JSON body' }, 400);
    }
    const rawHash = typeof body?.codeHash === 'string' ? body.codeHash.trim().toLowerCase() : '';
    const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';
    const desktopFp = typeof body?.desktopFp === 'string' ? body.desktopFp.trim() : '';
    const rawExpiresAt = Number(body?.expiresAt);

    if (!/^[0-9a-f]{64}$/.test(rawHash)) {
      return jsonWithCors(request, { ok: false, error: 'Invalid codeHash (expected 64-char hex)' }, 400);
    }
    if (!/^[A-Za-z0-9_-]{8,128}$/.test(sessionId) || sessionId === 'default-vault-session') {
      return jsonWithCors(request, { ok: false, error: 'Invalid sessionId' }, 400);
    }
    if (!/^[A-Za-z0-9_-]{8,128}$/.test(desktopFp)) {
      return jsonWithCors(request, { ok: false, error: 'Invalid desktopFp' }, 400);
    }
    const now = Date.now();
    if (!Number.isFinite(rawExpiresAt) || rawExpiresAt <= now) {
      return jsonWithCors(request, { ok: false, error: 'Invalid or expired expiresAt timestamp' }, 400);
    }

    const key = `pair:${rawHash}`;
    const existing =
      typeof this.ctx?.storage?.get === 'function'
        ? await this.ctx.storage.get(key)
        : this.pairingDirectoryFallback.get(key);
    if (existing && typeof existing.expiresAt === 'number' && now < existing.expiresAt) {
      return jsonWithCors(request, { ok: false, error: 'Pairing code is already active' }, 409);
    }

    const expiresAt = Math.min(Math.round(rawExpiresAt), now + 10 * 60 * 1000);
    const record = { sessionId, desktopFp, expiresAt };

    if (typeof this.ctx?.storage?.put === 'function') {
      await this.ctx.storage.put(key, record);
    } else {
      this.pairingDirectoryFallback.set(key, record);
    }
    await this.scheduleAlarmAt(expiresAt + 1000);

    return jsonWithCors(request, { ok: true, expiresAt }, 200);
  }

  private async handlePairResolve(request: Request, url: URL): Promise<Response> {
    const limited = await this.checkPairRateLimit(request, 'resolve');
    if (limited) return limited;

    const rawHash = (url.searchParams.get('codeHash') || '').trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(rawHash)) {
      return jsonWithCors(request, { ok: false, error: 'Invalid codeHash (expected 64-char hex)' }, 400);
    }

    const key = `pair:${rawHash}`;
    const entry =
      typeof this.ctx?.storage?.get === 'function'
        ? await this.ctx.storage.get(key)
        : this.pairingDirectoryFallback.get(key);

    if (!entry || typeof entry.expiresAt !== 'number' || Date.now() >= entry.expiresAt) {
      if (entry) {
        if (typeof this.ctx?.storage?.delete === 'function') {
          await this.ctx.storage.delete(key);
        } else {
          this.pairingDirectoryFallback.delete(key);
        }
      }
      return jsonWithCors(request, { ok: false, error: 'Pairing code expired or not found' }, 404);
    }

    return jsonWithCors(
      request,
      { ok: true, sessionId: entry.sessionId, desktopFp: entry.desktopFp },
      200
    );
  }

  private async clearPairingFailures(fingerprint: string): Promise<void> {
    this.pairingFailureCounts.delete(fingerprint);
    if (typeof this.ctx?.storage?.delete === 'function') {
      await this.ctx.storage.delete(`pairing_fail:${fingerprint}`);
    }
  }

  private findTargetSockets(senderWs: any, to: string): any[] {
    // 1. If Cloudflare getWebSockets tag query is available, use it for optimal speed
    if (typeof this.ctx.getWebSockets === 'function') {
      if (to === 'desktop') {
        return this.ctx.getWebSockets('desktop').filter((s: any) => s !== senderWs);
      }
      return this.ctx.getWebSockets(`fp:${to}`).filter((s: any) => s !== senderWs);
    }

    // 2. Fallback to in-memory map
    const matches: any[] = [];
    for (const [socket, meta] of this.connectedPeers.entries()) {
      if (socket === senderWs) continue;
      if (to === 'desktop' && meta.role === 'desktop') {
        matches.push(socket);
      } else if (meta.fingerprint === to) {
        matches.push(socket);
      }
    }
    return matches;
  }

  private broadcastPeerStatus(
    originWs: any,
    fingerprint: string,
    role: RelayRole,
    status: 'online' | 'offline'
  ): void {
    const statusMsg = JSON.stringify({
      type: 'PEER_STATUS',
      fingerprint,
      role,
      status,
      timestamp: Date.now()
    });

    const sockets =
      typeof this.ctx.getWebSockets === 'function'
        ? this.ctx.getWebSockets()
        : Array.from(this.connectedPeers.keys());

    for (const ws of sockets) {
      if (ws !== originWs) {
        try {
          ws.send(statusMsg);
        } catch {
          // Ignore write to stale socket
        }
      }
    }
  }
}

/**
 * Cloudflare Worker Default Fetch Handler
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // 1. Health check & tier introspection
    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response(
        JSON.stringify({
          status: 'healthy',
          service: 'ghostbrain-relay',
          architecture: 'Zero-Knowledge E2E Durable Object Tunnel',
          tier: 'cloudflare-workers-free-tier',
          hibernation: true,
          sqliteBacked: true,
          timestamp: new Date().toISOString()
        }),
        { headers: { 'Content-Type': 'application/json' } }
      );
    }

    // 2. Zero-Knowledge Pairing Directory Routes (manual code -> sessionId lookup by SHA-256 hash)
    if (url.pathname === '/pair/register' || url.pathname === '/pair/resolve') {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: buildPairCorsHeaders(request) });
      }
      const doId = env.RELAY_SESSION.idFromName('__pairing_directory__');
      const doStub = env.RELAY_SESSION.get(doId);
      const response = await doStub.fetch(request);
      const headers = new Headers(response.headers);
      for (const [k, v] of Object.entries(buildPairCorsHeaders(request))) {
        headers.set(k, v);
      }
      return new Response(response.body, { status: response.status, headers });
    }

    // 3. WebSocket Relay Route: /session/:sessionId (strictly anchored)
    const sessionMatch = url.pathname.match(/^\/session\/([a-zA-Z0-9_-]+)$/);
    if (sessionMatch) {
      const sessionId = sessionMatch[1];
      const doId = env.RELAY_SESSION.idFromName(sessionId);
      const doStub = env.RELAY_SESSION.get(doId);
      return doStub.fetch(request);
    }

    return new Response(JSON.stringify({ error: 'Route Not Found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }
};
