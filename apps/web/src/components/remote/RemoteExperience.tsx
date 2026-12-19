import { useEffect, useState } from 'react';
import { MobileRemote } from './MobileRemote';
import { ConnectModal } from '../landing/ConnectModal';
import { relayClient, parsePairingInput } from '../../lib/relay-client';
import { logWebDiagnostic, type UserSafeError } from '../../lib/errors';

export default function RemoteExperience() {
  const [pairing, setPairing] = useState(false);
  const [pairingError, setPairingError] = useState<UserSafeError | null>(null);

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash;
      if (!hash || !hash.includes('code=')) return;
      try {
        const parsed = parsePairingInput(hash);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        setPairing(false);
        setPairingError(null);
        void relayClient
          .pair(parsed.code, { sessionId: parsed.sessionId, expectedFp: parsed.expectedFp })
          .catch((err) => {
            setPairingError(logWebDiagnostic('remote:hash-pair', err));
          });
      } catch (err) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        setPairingError(logWebDiagnostic('remote:hash-parse', err));
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Reconnect resilience when network returns or mobile tab regains focus
  useEffect(() => {
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const attemptReconnect = () => {
      const snap = relayClient.getSnapshot();
      if (!snap.paired) return;
      const recoverableError =
        snap.status === 'error' &&
        /no authenticated session|closed|unreachable|timed out/i.test(snap.error || '');
      if (snap.status === 'disconnected' || recoverableError) {
        if (retryTimer) clearTimeout(retryTimer);
        retryTimer = setTimeout(() => {
          void relayClient.connect().catch(() => {});
        }, 400);
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') attemptReconnect();
    };
    window.addEventListener('online', attemptReconnect);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      if (retryTimer) clearTimeout(retryTimer);
      window.removeEventListener('online', attemptReconnect);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return (
    <>
      <MobileRemote
        onOpenConnectModal={() => {
          setPairingError(null);
          setPairing(true);
        }}
        initialPairingError={pairingError}
        onClearPairingError={() => setPairingError(null)}
      />
      <ConnectModal
        isOpen={pairing}
        onClose={() => setPairing(false)}
        onSuccessfulPair={() => {
          setPairingError(null);
          setPairing(false);
        }}
      />
    </>
  );
}
