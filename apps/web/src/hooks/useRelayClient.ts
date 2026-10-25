import { useEffect, useSyncExternalStore } from 'react';
import { relayClient } from '../lib/relay-client';
export type { HostTelemetry, RemoteChatMessage } from '../lib/relay-client';
export interface RemoteCitation { label?: string; tag?: string; file?: string; relPath?: string; docPath?: string; score?: number; line?: number; headingPath?: string }
export interface UseRelayClientOptions { autoConnect?: boolean }

export function useRelayClient(options: UseRelayClientOptions = {}) {
  const snapshot = useSyncExternalStore(relayClient.subscribe, relayClient.getSnapshot, relayClient.getSnapshot);
  useEffect(() => {
    if (options.autoConnect && relayClient.getSnapshot().paired && relayClient.getSnapshot().status === 'disconnected') void relayClient.connect().catch(() => {});
    // The shared connection belongs to the page, not a modal's mount lifetime.
  }, [options.autoConnect]);
  return {
    ...snapshot,
    connect: relayClient.connect,
    pair: (code: string) => relayClient.pair(code),
    sendQuery: (query: string) => relayClient.sendQuery(query),
    clearTimeline: () => relayClient.clearTimeline(),
    disconnect: relayClient.disconnect,
    forgetPairing: relayClient.forgetPairing,
  };
}
