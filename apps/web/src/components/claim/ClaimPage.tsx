import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { BreadcrumbNav } from '../landing/SecondaryPages';
import {
  DODO_SIGNER_URL,
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SIZE_MB,
  R2_INSTALLER_URL,
  R2_INSTALLER_VERSION,
  type SiteRoute,
} from '../landing/siteData';
import { UserErrorBanner } from '../common/UserErrorBanner';
import { logWebDiagnostic, type UserSafeError } from '../../lib/errors';

interface ClaimPageProps {
  onNavigate: (route: SiteRoute) => void;
}

type LicenseTier = 'PERSONAL' | 'CLOUD_PLUS' | 'CLINIC';

interface ClaimResult {
  tier: LicenseTier;
  token: string;
  expiresAt: string;
}

const TIER_LABELS: Record<LicenseTier, string> = {
  PERSONAL: 'Personal Pro',
  CLOUD_PLUS: 'Cloud+',
  CLINIC: 'Clinic Air-Gap',
};

const MAX_PENDING_RETRIES = 4;
const PENDING_RETRY_DELAY_MS = 2500;

function readInitialPaymentId(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('payment_id') ||
      params.get('paymentId') ||
      params.get('subscription_id') ||
      ''
    ).trim();
  } catch {
    return '';
  }
}

function formatExpiryDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '1 year from purchase';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function makeClaimError(
  userMessage: string,
  actionLabel = 'Try Again',
  retryable = true
): UserSafeError {
  return {
    code: 'LICENSE_INVALID',
    userMessage,
    actionLabel,
    retryable,
  };
}

export const ClaimPage: React.FC<ClaimPageProps> = ({ onNavigate }) => {
  const [paymentIdInput, setPaymentIdInput] = useState<string>(() =>
    readInitialPaymentId()
  );
  const [activePaymentId, setActivePaymentId] = useState<string>(() =>
    readInitialPaymentId()
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [pendingAttempt, setPendingAttempt] = useState<number>(0);
  const [claim, setClaim] = useState<ClaimResult | null>(null);
  const [error, setError] = useState<UserSafeError | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef<boolean>(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const lookupClaim = useCallback(
    async (rawId: string, attempt = 0) => {
      const paymentId = rawId.trim();
      clearTimer();

      if (!paymentId) {
        setLoading(false);
        setPendingAttempt(0);
        setClaim(null);
        setError(
          makeClaimError(
            'Enter the payment reference from your checkout receipt to retrieve your license key.',
            'Try Again',
            true
          )
        );
        return;
      }

      setLoading(true);
      setError(null);
      setPendingAttempt(attempt);

      try {
        const res = await fetch(
          `${DODO_SIGNER_URL}/claim?payment_id=${encodeURIComponent(paymentId)}`,
          {
            method: 'GET',
            headers: { Accept: 'application/json' },
            cache: 'no-store',
          }
        );

        if (cancelledRef.current) return;

        const data = (await res.json().catch(() => null)) as
          | {
              ok?: boolean;
              pending?: boolean;
              tier?: LicenseTier;
              token?: string;
              expiresAt?: string;
            }
          | null;

        if (res.ok && data?.ok && data.token && data.tier && data.expiresAt) {
          setClaim({
            tier: data.tier,
            token: data.token,
            expiresAt: data.expiresAt,
          });
          setLoading(false);
          setPendingAttempt(0);
          return;
        }

        if (res.status === 404 && data?.pending) {
          if (attempt < MAX_PENDING_RETRIES) {
            timerRef.current = window.setTimeout(() => {
              if (!cancelledRef.current) {
                void lookupClaim(paymentId, attempt + 1);
              }
            }, PENDING_RETRY_DELAY_MS);
            return;
          }

          setLoading(false);
          setPendingAttempt(0);
          setError(
            makeClaimError(
              'Your payment is still being confirmed. Wait a moment and try again using the same payment reference.',
              'Check Again',
              true
            )
          );
          return;
        }

        if (res.status === 400) {
          setLoading(false);
          setPendingAttempt(0);
          setError(
            makeClaimError(
              'That payment reference does not look right. Double-check the reference from your checkout receipt and try again.',
              'Try Again',
              true
            )
          );
          return;
        }

        logWebDiagnostic('claim-license', new Error(`Claim lookup HTTP ${res.status}`));
        setLoading(false);
        setPendingAttempt(0);
        setError(
          makeClaimError(
            'We could not retrieve your license key right now. Please try again in a moment.',
            'Try Again',
            true
          )
        );
      } catch (err) {
        if (cancelledRef.current) return;
        logWebDiagnostic('claim-license', err);
        setLoading(false);
        setPendingAttempt(0);
        setError(
          makeClaimError(
            'We could not reach the license service. Check your connection and try again.',
            'Try Again',
            true
          )
        );
      }
    },
    [clearTimer]
  );

  useEffect(() => {
    cancelledRef.current = false;
    if (activePaymentId) {
      void lookupClaim(activePaymentId, 0);
    }
    return () => {
      cancelledRef.current = true;
      clearTimer();
    };
  }, [activePaymentId, lookupClaim, clearTimer]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = paymentIdInput.trim();
    setClaim(null);
    setActivePaymentId(cleaned);
    if (cleaned === activePaymentId) {
      void lookupClaim(cleaned, 0);
    }
  };

  const handleCopyKey = async () => {
    if (!claim) return;
    try {
      await navigator.clipboard.writeText(claim.token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch (err) {
      logWebDiagnostic('claim-copy', err);
      setError(
        makeClaimError(
          'Your browser blocked clipboard access. Select the key text below and copy it manually, or download the .txt backup.',
          'Dismiss',
          false
        )
      );
    }
  };

  const handleDownloadTxt = () => {
    if (!claim) return;
    const planLabel = TIER_LABELS[claim.tier] || claim.tier;
    const content = [
      'GhostBrain Offline License Key',
      '================================',
      `Plan: ${planLabel}`,
      `Valid Until: ${formatExpiryDate(claim.expiresAt)}`,
      '',
      'License Key:',
      claim.token,
      '',
      'How to activate in GhostBrain Desktop:',
      `1. Install and open GhostBrain v${R2_INSTALLER_VERSION} on Windows.`,
      '2. Open Settings -> License & Plan.',
      '3. Paste the license key above and click Activate.',
      '4. Activation works 100% offline with zero phone-home.',
      '',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ghostbrain-license-${claim.tier.toLowerCase()}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="pb-24 bg-[#0F1411] text-[#F5F2EB] min-h-[75vh]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(780px,calc(100%-32px))] mx-auto">
        <div className="max-w-2xl">
          <span className="section-kicker inline-flex items-center gap-2">
            <KeyRound className="w-3.5 h-3.5 text-[#86CFA0]" aria-hidden="true" />
            <span>Offline License Delivery</span>
          </span>
          <h1 className="font-serif text-[clamp(34px,4.8vw,56px)] font-normal text-[#F5F2EB] tracking-[-0.035em] leading-[1.03] mt-3">
            Claim your GhostBrain license key.
          </h1>
          <p className="text-[#BCC8BC] text-base mt-3 leading-relaxed">
            Works 100% offline — instant license key, zero phone-home, and no always-online account required.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-8 p-5 rounded-2xl border border-[#2D3D32] bg-[#161E19] flex flex-col sm:flex-row gap-3"
        >
          <div className="flex-1 min-w-0">
            <label htmlFor="claim-payment-id" className="sr-only">
              Payment reference
            </label>
            <input
              id="claim-payment-id"
              type="text"
              value={paymentIdInput}
              onChange={(e) => setPaymentIdInput(e.target.value)}
              placeholder="Paste your payment reference (e.g. pay_...)"
              autoComplete="off"
              className="gb-claim-input w-full h-11 px-3.5 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="btn primary h-11 px-5 whitespace-nowrap"
          >
            {loading ? 'Checking...' : 'Find License Key'}
          </button>
        </form>

        {!claim && !loading && !error && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-[#2D3D32] bg-[#141B17] text-xs text-[#BCC8BC]">
            <span>Need the Windows desktop app first?</span>
            <a
              href={R2_INSTALLER_URL}
              download={R2_INSTALLER_FILENAME}
              className="gb-link-sage inline-flex items-center gap-1.5 text-xs"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                Download GhostBrain v{R2_INSTALLER_VERSION} ({R2_INSTALLER_SIZE_MB})
              </span>
            </a>
          </div>
        )}

        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 p-5 rounded-xl border border-[#2D3D32] bg-[#161E19] flex items-center gap-3 text-sm text-[#DCE5DD]"
          >
            <Loader2
              className="w-4 h-4 animate-spin shrink-0 text-[#86CFA0]"
              aria-hidden="true"
            />
            <span>
              {pendingAttempt > 0
                ? 'Confirming your purchase — hang tight for a moment...'
                : 'Looking up your license key...'}
            </span>
          </div>
        )}

        {error && !loading && (
          <div className="mt-6">
            <UserErrorBanner
              error={error}
              variant="dark"
              onAction={() => {
                if (error.retryable && paymentIdInput.trim()) {
                  void lookupClaim(paymentIdInput.trim(), 0);
                } else {
                  setError(null);
                }
              }}
              onDismiss={() => setError(null)}
            />
          </div>
        )}

        {claim && (
          <section className="mt-8 p-6 sm:p-7 rounded-2xl border border-[#435B4B] bg-[#161E19]">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#2D3D32]">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#F5F2EB]">
                <ShieldCheck
                  className="w-4 h-4 text-[#86CFA0]"
                  aria-hidden="true"
                />
                <span>{TIER_LABELS[claim.tier]} License Ready</span>
              </div>
              <span className="text-xs font-mono text-[#BCC8BC]">
                Valid until {formatExpiryDate(claim.expiresAt)}
              </span>
            </div>

            <div className="mt-5">
              <label
                htmlFor="ghostbrain-license-token"
                className="block text-xs font-mono uppercase tracking-[0.08em] text-[#BCC8BC] mb-2"
              >
                Your Offline License Key
              </label>
              <textarea
                id="ghostbrain-license-token"
                readOnly
                value={claim.token}
                rows={4}
                onFocus={(e) => e.currentTarget.select()}
                className="gb-claim-textarea w-full p-3.5 rounded-lg break-all resize-none"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleCopyKey}
                className="btn primary"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>Copy License Key</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="btn"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download .txt Backup</span>
              </button>
              <a
                href={R2_INSTALLER_URL}
                download={R2_INSTALLER_FILENAME}
                className="gb-btn-emerald"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download GhostBrain for Windows (v{R2_INSTALLER_VERSION})</span>
              </a>
            </div>

            <div className="mt-5 p-4 rounded-xl border border-[#385240] bg-[#131C16] flex items-start gap-3">
              <ShieldAlert
                className="w-4 h-4 text-[#86CFA0] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="text-xs text-[#BCC8BC] leading-relaxed">
                <strong className="text-[#F5F2EB]">Windows SmartScreen first-run tip:</strong>{' '}
                If Windows displays &ldquo;Windows protected your PC&rdquo; when launching the installer, click{' '}
                <strong className="text-[#F5F2EB]">More info &rarr; Run anyway</strong>. Installer size:{' '}
                <span className="font-mono text-[#F5F2EB]">{R2_INSTALLER_SIZE_MB}</span>.{' '}
                <a
                  href="/download"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/download');
                  }}
                  className="gb-link-sage inline-flex items-center gap-1"
                >
                  <span>Verify SHA-256 checksum</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[#2D3D32]">
              <h2 className="text-sm font-semibold text-[#F5F2EB] mb-3">
                Activate on your PC (works 100% offline)
              </h2>
              <ol className="space-y-2 text-sm text-[#BCC8BC] list-decimal list-inside">
                <li>Install and open GhostBrain on Windows.</li>
                <li>
                  Go to <strong className="text-[#F5F2EB]">Settings &rarr; License &amp; Plan</strong>.
                </li>
                <li>
                  Paste your license key and click{' '}
                  <strong className="text-[#F5F2EB]">Activate</strong>. Zero internet check required.
                </li>
              </ol>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
