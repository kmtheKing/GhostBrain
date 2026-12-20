import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { BreadcrumbNav } from '../landing/SecondaryPages';
import { DODO_SIGNER_URL, type SiteRoute } from '../landing/siteData';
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

function makeClaimError(userMessage: string, actionLabel = 'Try Again', retryable = true): UserSafeError {
  return {
    code: 'LICENSE_INVALID',
    userMessage,
    actionLabel,
    retryable,
  };
}

export const ClaimPage: React.FC<ClaimPageProps> = ({ onNavigate }) => {
  const [paymentIdInput, setPaymentIdInput] = useState<string>(() => readInitialPaymentId());
  const [activePaymentId, setActivePaymentId] = useState<string>(() => readInitialPaymentId());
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
          | { ok?: boolean; pending?: boolean; tier?: LicenseTier; token?: string; expiresAt?: string }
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
      '1. Open GhostBrain on Windows.',
      '2. Open Settings -> License & Plan.',
      '3. Paste the license key above and click Activate.',
      '4. Verification runs 100% offline on your PC.',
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
    <div className="pb-24 bg-[#111412] text-[#F5F3EE] min-h-[75vh]">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="w-[min(760px,calc(100%-40px))] mx-auto">
        <div className="max-w-2xl">
          <span className="section-kicker inline-flex items-center gap-2">
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Offline License Delivery</span>
          </span>
          <h1 className="font-serif text-[clamp(34px,4.5vw,56px)] font-normal text-[#F5F3EE] tracking-[-0.04em] leading-[1.02] mt-3">
            Claim your GhostBrain license key.
          </h1>
          <p className="text-[#C0C5BC] text-base mt-3 leading-relaxed">
            Your key activates GhostBrain offline using cryptographic verification — no always-online account or background tracking required.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-8 p-5 rounded-xl border border-[#353E36] bg-[#1B201C] flex flex-col sm:flex-row gap-3"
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
              className="w-full h-11 px-3.5 rounded-lg border border-[#353E36] bg-[#111412] text-[#F5F3EE] placeholder:text-[#7D857B] text-sm font-mono focus:outline-none focus:border-[#F5F3EE]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-11 px-5 rounded-lg bg-[#F5F3EE] text-[#111412] text-sm font-semibold hover:bg-[#E7E3D8] transition disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {loading ? 'Checking...' : 'Find License Key'}
          </button>
        </form>

        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 p-5 rounded-xl border border-[#353E36] bg-[#1B201C] flex items-center gap-3 text-sm text-[#D6DBD3]"
          >
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            <span>
              {pendingAttempt > 0
                ? 'Confirming your purchase with the payment provider...'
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
          <section className="mt-8 p-6 rounded-2xl border border-[#475349] bg-[#1B201C]">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#353E36]">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-[#F5F3EE]">
                <ShieldCheck className="w-4 h-4 text-[#9BE2B5]" aria-hidden="true" />
                <span>{TIER_LABELS[claim.tier]} License Ready</span>
              </div>
              <span className="text-xs font-mono text-[#C0C5BC]">
                Valid until {formatExpiryDate(claim.expiresAt)}
              </span>
            </div>

            <div className="mt-5">
              <label
                htmlFor="ghostbrain-license-token"
                className="block text-xs uppercase tracking-[0.08em] text-[#C0C5BC] mb-2"
              >
                Your Offline License Key
              </label>
              <textarea
                id="ghostbrain-license-token"
                readOnly
                value={claim.token}
                rows={4}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full p-3.5 rounded-lg border border-[#353E36] bg-[#111412] text-[#F5F3EE] font-mono text-xs leading-relaxed break-all resize-none focus:outline-none focus:border-[#F5F3EE]"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleCopyKey}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#F5F3EE] text-[#111412] text-sm font-semibold hover:bg-[#E7E3D8] transition cursor-pointer"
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
                className="inline-flex items-center gap-2 h-11 px-5 rounded-lg border border-[#475349] bg-transparent text-[#F5F3EE] text-sm font-medium hover:bg-[#242B25] transition cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download .txt Backup</span>
              </button>
            </div>

            <div className="mt-6 pt-5 border-t border-[#353E36]">
              <h2 className="text-sm font-semibold text-[#F5F3EE] mb-3">
                Activate on your PC (works 100% offline)
              </h2>
              <ol className="space-y-2 text-sm text-[#C0C5BC] list-decimal list-inside">
                <li>Open GhostBrain on Windows.</li>
                <li>
                  Open <strong className="text-[#F5F3EE]">Settings &rarr; License &amp; Plan</strong>.
                </li>
                <li>
                  Paste your <code className="font-mono text-xs text-[#F5F3EE]">GB1...</code> key and click{' '}
                  <strong className="text-[#F5F3EE]">Activate</strong>.
                </li>
              </ol>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
