import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Dialog } from '../../ui';
import { relayClient, parsePairingInput } from '../../lib/relay-client';
import { UserErrorBanner } from '../common/UserErrorBanner';
import { logWebDiagnostic, type UserSafeError } from '../../lib/errors';

export function ConnectModal({
  isOpen,
  onClose,
  onSuccessfulPair
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccessfulPair: () => void;
}) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UserSafeError | null>(null);
  const attempt = useRef(0);

  useEffect(() => {
    if (isOpen) {
      setCode('');
      setError(null);
    }
  }, [isOpen]);

  const close = () => {
    attempt.current++;
    if (busy) relayClient.disconnect();
    setBusy(false);
    setCode('');
    setError(null);
    onClose();
  };

  const pair = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const id = ++attempt.current;
    setError(null);
    try {
      const parsed = parsePairingInput(code);
      setBusy(true);
      await relayClient.pair(parsed.code, { sessionId: parsed.sessionId, expectedFp: parsed.expectedFp });
      if (id === attempt.current) {
        setCode('');
        onSuccessfulPair();
      }
    } catch (cause) {
      if (id === attempt.current) {
        setError(logWebDiagnostic('remote:pair', cause));
      }
    } finally {
      if (id === attempt.current) setBusy(false);
    }
  };

  const onInput = (raw: string) => {
    if (raw.includes('code=') || raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('#')) {
      setCode(raw.trim());
    } else {
      setCode(raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12));
    }
  };

  return (
    <Dialog
      open={isOpen}
      onClose={close}
      title="Pair with your desktop"
      description="Scan the QR code in desktop Connected Devices, or enter your 8-character invitation code below."
    >
      <div className="gb-pair-form">
        <form onSubmit={pair}>
          <label htmlFor="desktop-pairing-code">Desktop pairing code</label>
          <input
            className="gb-input gb-code"
            id="desktop-pairing-code"
            value={code}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="characters"
            placeholder="GB-XXXX-XXXX or paste pairing link"
            disabled={busy}
            onChange={(event) => onInput(event.target.value)}
          />
          <UserErrorBanner
            variant="light"
            error={error}
            onAction={() => {
              setError(null);
              setCode('');
            }}
            onDismiss={() => setError(null)}
          />
          <Button type="submit" variant="primary" className="w-full" disabled={busy || !code.trim()}>
            {busy ? 'Waiting for desktop verification…' : 'Verify desktop invitation'}
          </Button>
          <Button type="button" variant="secondary" className="w-full" onClick={close}>
            {busy ? 'Cancel connection' : 'Cancel'}
          </Button>
        </form>
        <p>
          Scanning the desktop QR code opens this companion and pairs automatically. Codes are cleared from the
          address bar immediately.
        </p>
      </div>
    </Dialog>
  );
}
