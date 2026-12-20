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

/**
 * SQLite-backed Durable Object managing single-user Zero-Knowledge E2E relay room.
 * Utilizes the Cloudflare WebSocket Hibernation API for 0 GB-s duration cost while idle.
 */
export class RelaySessionDO {
  ctx: any;
  env: Env;
  private connectedPeers: Map<any, { role: RelayRole; fingerprint: string }>;
  private pairingFailureCounts: Map<string, number>;

  constructor(ctx: any, env: Env) {
    this.ctx = ctx;
    this.env = env;
    this.connectedPeers = new Map();
    this.pairingFailureCounts = new Map();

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

    const url = new URL(request.url);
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

    // 2. WebSocket Relay Route: /session/:sessionId
    const sessionMatch = url.pathname.match(/^\/session\/([a-zA-Z0-9_-]+)/);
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
