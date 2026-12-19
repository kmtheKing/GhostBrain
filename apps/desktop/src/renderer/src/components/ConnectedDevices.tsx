import { useCallback, useEffect, useState } from 'react';
import { Monitor, Smartphone, ShieldCheck, X } from 'lucide-react';
import type { PairedDeviceRecord, PairingSessionInfo } from '@ghostbrain/shared-types';
import { Badge, Button, Dialog, EmptyState, IconButton, QrCodeSvg } from '../../../../../web/src/ui';
import { UserErrorBanner } from './UserErrorBanner';
import { toUserSafeError, type UserSafeError } from '../errors';

export function ConnectedDevices({ active, relayConnected }: { active: boolean; relayConnected: boolean }) {
  const [devices, setDevices] = useState<PairedDeviceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UserSafeError | null>(null);
  const [pairOpen, setPairOpen] = useState(false);
  const [invite, setInvite] = useState<(PairingSessionInfo & { deadline: number }) | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [revoke, setRevoke] = useState<PairedDeviceRecord | null>(null);
  const [copied, setCopied] = useState(false);

  const refresh = async () => {
    if (!window.ghostbrain) throw Error('offline');
    setDevices(await window.ghostbrain.listPairedDevices());
  };

  useEffect(() => {
    if (!active) {
      setPairOpen(false);
      setInvite(null);
      setRevoke(null);
      return;
    }
    let live = true;
    setLoading(true);
    const update = () => {
      if (!window.ghostbrain) {
        setError(toUserSafeError('offline', 'relay'));
        setLoading(false);
        return;
      }
      void window.ghostbrain
        .listPairedDevices()
        .then((rows) => {
          if (live) {
            setDevices(rows);
            setError(null);
          }
        })
        .catch((err) => {
          if (live) setError(toUserSafeError(err, 'relay'));
        })
        .finally(() => {
          if (live) setLoading(false);
        });
    };
    update();
    const unsub = window.ghostbrain?.onDevicesUpdated?.(update);
    return () => {
      live = false;
      unsub?.();
    };
  }, [active]);

  useEffect(() => {
    if (!invite) return;
    const tick = () => setSeconds(Math.max(0, Math.floor((invite.deadline - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [invite]);

  const generate = useCallback(async () => {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      if (!window.ghostbrain) throw Error('offline');
      const session = await window.ghostbrain.generatePairingSession();
      if (!session.userCode || session.expiresInSec <= 0) throw Error('expired');
      setInvite({ ...session, deadline: Date.now() + session.expiresInSec * 1000 });
      setSeconds(session.expiresInSec);
    } catch (err) {
      setError(toUserSafeError(err, 'relay'));
    } finally {
      setBusy(false);
    }
  }, []);

  // Auto-generate a scannable invitation when the modal opens
  useEffect(() => {
    if (pairOpen && !invite && !busy && window.ghostbrain) {
      void generate();
    }
  }, [pairOpen, invite, busy, generate]);

  const closePairModal = () => {
    if (!busy) {
      setPairOpen(false);
      setInvite(null);
      setCopied(false);
    }
  };

  useEffect(() => {
    if (!pairOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closePairModal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pairOpen, busy]);

  const copyLink = async () => {
    if (!invite?.qrPayload) return;
    try {
      await navigator.clipboard.writeText(invite.qrPayload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  return (
    <section className="gb-destination gb-management">
      <header>
        <div>
          <h1>Your authorized devices.</h1>
          <p>Your desktop remains the AI host. Authorization and a live connection are separate states.</p>
        </div>
        <Button
          variant="primary"
          data-purpose="open-pair-modal-btn"
          disabled={!window.ghostbrain || busy}
          onClick={() => {
            setError(null);
            setPairOpen(true);
          }}
        >
          Pair a device
        </Button>
      </header>

      <div className="gb-management-summary">
        <div>
          <Monitor size={18} />
          <span>Relay transport</span>
          <strong>{relayConnected ? 'Connected' : 'Disconnected'}</strong>
        </div>
        <div>
          <ShieldCheck size={18} />
          <span>Authorized records</span>
          <strong>{loading ? 'Loading…' : devices.length}</strong>
        </div>
      </div>

      {error && (
        <UserErrorBanner
          error={error}
          onAction={() => {
            setError(null);
            void refresh().catch((err) => setError(toUserSafeError(err, 'relay')));
          }}
          onDismiss={() => setError(null)}
        />
      )}

      {loading ? (
        <p role="status">Loading device records…</p>
      ) : devices.length ? (
        <ul className="gb-authorized-devices">
          {devices.map((device) => {
            const isLive = Boolean(device.connectionType?.includes('Connected'));
            return (
              <li key={device.id}>
                <Smartphone size={22} />
                <div>
                  <h2>{device.name || 'Authorized device'}</h2>
                  <p className="gb-device-identifier">Device ID: {device.id}</p>
                  <p>Connection: {isLive ? 'Connected (Encrypted Relay)' : 'Authorized (Idle)'}</p>
                  <p>
                    Last reported activity:{' '}
                    {device.lastPingAt && Number.isFinite(new Date(device.lastPingAt).getTime())
                      ? new Date(device.lastPingAt).toLocaleString()
                      : 'Unavailable'}
                  </p>
                </div>
                <div className="gb-row">
                  <Badge tone={isLive ? 'success' : undefined}>{isLive ? 'Connected' : 'Authorized'}</Badge>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setError(null);
                      setRevoke(device);
                    }}
                  >
                    Revoke access
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        !error && (
          <EmptyState title="No authorized devices">
            A device appears here only after the desktop records its authorization.
          </EmptyState>
        )
      )}

      {pairOpen && (
        <div
          className="gb-modal-backdrop"
          data-purpose="pair-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closePairModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pair-device-title"
            className="gb-modal-card"
            data-purpose="pair-device-modal"
          >
            <div className="gb-dialog-head" style={{ marginBottom: 0 }}>
              <h2 id="pair-device-title">Pair a device</h2>
              <IconButton
                label="Close pair a device dialog"
                variant="ghost"
                data-purpose="close-pair-modal-btn"
                onClick={closePairModal}
              >
                <X size={18} />
              </IconButton>
            </div>
            <p className="gb-modal-desc">
              Scan the QR code with your phone camera or enter the 8-character invitation code at
              ghostbrain.kamalmoayed.workers.dev/remote.
            </p>

            {invite ? (
              <div className="gb-pair-session" style={{ marginBottom: 0 }}>
                <p role="status" style={{ textAlign: 'center', margin: 0 }}>
                  {seconds > 0
                    ? `Invitation expires in ${seconds} seconds.`
                    : 'Invitation expired. Create a new one to retry.'}
                </p>
                {seconds > 0 && (
                  <>
                    {invite.qrPayload && (
                      <div className="gb-qr-card" data-qr-payload={invite.qrPayload}>
                        <QrCodeSvg value={invite.qrPayload} size={196} label="Desktop pairing QR code" />
                      </div>
                    )}
                    <label style={{ fontSize: '12px', color: 'var(--gb-muted)', textAlign: 'center' }}>
                      Fallback pairing code
                    </label>
                    <output
                      aria-label="Pairing code"
                      className="gb-code"
                      style={{ textAlign: 'center', fontWeight: 700 }}
                    >
                      {invite.userCode}
                    </output>
                    {invite.qrPayload && (
                      <Button variant="secondary" onClick={() => void copyLink()}>
                        {copied ? 'Pairing link copied' : 'Copy pairing link'}
                      </Button>
                    )}
                  </>
                )}
              </div>
            ) : (
              <p role="status" className="gb-modal-desc" style={{ textAlign: 'center' }}>
                {busy ? 'Generating scannable pairing QR code…' : 'Create an invitation to generate a QR code.'}
              </p>
            )}

            <div className="gb-row" style={{ justifyContent: 'center' }}>
              <Button
                variant="primary"
                data-purpose="create-invitation-btn"
                disabled={busy}
                onClick={() => void generate()}
              >
                {busy ? 'Creating invitation…' : 'Create invitation'}
              </Button>
              <Button variant="secondary" disabled={busy} onClick={closePairModal}>
                Close
              </Button>
            </div>

            {error && <UserErrorBanner error={error} onDismiss={() => setError(null)} />}
          </div>
        </div>
      )}

      <Dialog
        open={!!revoke}
        onClose={() => {
          if (!busy) setRevoke(null);
        }}
        title="Revoke device access?"
        description="This desktop will remove the device’s authorization. It must pair again to request access."
      >
        <div className="gb-row">
          <Button variant="secondary" disabled={busy} onClick={() => setRevoke(null)}>
            Keep access
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => {
              if (!revoke) return;
              setBusy(true);
              setError(null);
              void window.ghostbrain
                .revokePairedDevice(revoke.id)
                .then(async (ok) => {
                  if (!ok) throw Error('Failed');
                  await refresh();
                  setRevoke(null);
                })
                .catch((err) => setError(toUserSafeError(err, 'relay')))
                .finally(() => setBusy(false));
            }}
          >
            Confirm revoke
          </Button>
        </div>
        {error && <UserErrorBanner error={error} onDismiss={() => setError(null)} />}
      </Dialog>
    </section>
  );
}
