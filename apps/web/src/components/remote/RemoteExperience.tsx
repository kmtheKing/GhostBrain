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
