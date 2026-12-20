import { useCallback, useEffect, useState } from 'react';
import { Monitor, Smartphone, ShieldCheck, X, Copy, Check, FileText } from 'lucide-react';
import type { PairedDeviceRecord, PairingSessionInfo } from '@ghostbrain/shared-types';
import { Badge, Button, Dialog, EmptyState, IconButton, QrCodeSvg } from '../../../../../web/src/ui';
import { UserErrorBanner } from './UserErrorBanner';
import { toUserSafeError, type UserSafeError } from '../errors';
import { copyTextToClipboard } from '../lib/clipboard';

const REMOTE_TRUST_QUOTE =
  'Your computer stores and processes your knowledge. Your phone is a remote window into your desktop workspace. You control which device can connect.';

export function ConnectedDevices({ active, relayConnected }: { active: boolean; relayConnected: boolean }) {
  const [devices, setDevices] = useState<PairedDeviceRecord[]>([]);
  const [capturedItems, setCapturedItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<UserSafeError | null>(null);
  const [pairOpen, setPairOpen] = useState(false);
  const [invite, setInvite] = useState<(PairingSessionInfo & { deadline: number }) | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [revoke, setRevoke] = useState<PairedDeviceRecord | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const refresh = async () => {
    if (!window.ghostbrain) throw Error('offline');
    const bridge = window.ghostbrain as any;
    if (bridge?.getDeviceHistory) {
      const res = await bridge.getDeviceHistory();
      if (res && Array.isArray(res.devices)) {
        setDevices(res.devices);
        setCapturedItems(Array.isArray(res.capturedItems) ? res.capturedItems : []);
        return;
      }
    }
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
      void refresh()
        .then(() => {
          if (live) {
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
    setCopiedLink(false);
    setCopiedCode(false);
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
      setCopiedLink(false);
      setCopiedCode(false);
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
    if (await copyTextToClipboard(invite.qrPayload)) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const copyCode = async () => {
    if (!invite?.userCode) return;
    if (await copyTextToClipboard(invite.userCode)) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    }
  };

  return (
    <section className="gb-destination gb-management">
      <header>
        <div>
          <h1>Your Paired Devices.</h1>
          <p>Your desktop stays in charge of your AI and files. Device Approval and a live connection are separate states.</p>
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
          Connect My Phone
        </Button>
      </header>

      <blockquote className="gb-remote-quote-callout" data-purpose="remote-trust-quote">
        <ShieldCheck size={18} aria-hidden="true" />
        <p>“{REMOTE_TRUST_QUOTE}”</p>
      </blockquote>

      <div className="gb-management-summary">
        <div>
          <Monitor size={18} />
          <span>Remote Connectivity Service</span>
          <strong>{relayConnected ? 'Connected' : 'Disconnected'}</strong>
        </div>
        <div>
          <ShieldCheck size={18} />
          <span>Paired Devices</span>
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
                  <h2>{device.name || 'Paired device'}</h2>
                  <p className="gb-device-identifier">Device ID: {device.id}</p>
                  <p>Connection: {isLive ? 'Connected (Encrypted Remote Link)' : 'Approved (Idle)'}</p>
                  <p>
                    Last reported activity:{' '}
                    {device.lastPingAt && Number.isFinite(new Date(device.lastPingAt).getTime())
                      ? new Date(device.lastPingAt).toLocaleString()
                      : 'Unavailable'}
                  </p>
                </div>
                <div className="gb-row">
                  <Badge tone={isLive ? 'success' : undefined}>{isLive ? 'Connected' : 'Approved'}</Badge>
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
          <EmptyState title="No Paired Devices">
            A device appears here only after you complete Device Approval on this computer.
          </EmptyState>
        )
      )}

      <div className="gb-management-toolbar">
        <h2>Added to Knowledge by Devices</h2>
        <Badge>{capturedItems.length} item{capturedItems.length === 1 ? '' : 's'}</Badge>
      </div>
      {capturedItems.length === 0 ? (
        <div className="gb-empty-inline">
          <strong>No notes captured from devices yet</strong>
          <p>
            Use <strong>“Send Note to PC”</strong> from your paired phone on <code>/remote</code> to save quick notes
            (such as <code>Quick-Note-*.md</code>) straight into your local knowledge folder.
          </p>
        </div>
      ) : (
        <ul className="gb-authorized-devices">
          {capturedItems.map((item: any, idx: number) => {
            const name = item.filename || item.fileName || item.relPath || 'Quick-Note.md';
            const ts = item.createdAt || item.timestamp;
            return (
              <li key={item.id || item.absPath || `${name}-${idx}`}>
                <FileText size={20} />
                <div>
                  <h2>{name}</h2>
                  <p>{item.relPath || item.absPath || 'Local knowledge folder'}</p>
                  {ts ? <p>Saved: {new Date(ts).toLocaleString()}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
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
              <h2 id="pair-device-title">Connect My Phone</h2>
              <IconButton
                label="Close Connect My Phone dialog"
                variant="ghost"
                data-purpose="close-pair-modal-btn"
                onClick={closePairModal}
              >
                <X size={18} />
              </IconButton>
            </div>
            <blockquote className="gb-remote-quote-callout gb-remote-quote-compact">
              <ShieldCheck size={15} aria-hidden="true" />
              <p>“{REMOTE_TRUST_QUOTE}”</p>
            </blockquote>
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
                    <div className="gb-code-copy-row">
                      <output
                        aria-label="Pairing code"
                        className="gb-code"
                        style={{ textAlign: 'center', fontWeight: 700, flex: 1 }}
                      >
                        {invite.userCode}
                      </output>
                      <Button
                        variant="secondary"
                        data-purpose="copy-pairing-code-btn"
                        onClick={() => void copyCode()}
                      >
                        {copiedCode ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                        {copiedCode ? 'Copied!' : 'Copy code'}
                      </Button>
                    </div>
                    {invite.qrPayload && (
                      <Button
                        variant="secondary"
                        data-purpose="copy-pairing-link-btn"
                        onClick={() => void copyLink()}
                      >
                        {copiedLink ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                        {copiedLink ? 'Copied!' : 'Copy pairing link'}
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
        description="This desktop will remove this device’s Device Approval. It must connect again to request access."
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
