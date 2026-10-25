import React, { useState } from 'react';
import { Key, X, ShieldCheck, ArrowRight } from 'lucide-react';
import { relayClient, normalizePairingCode } from '../../lib/relay-client';

interface ConnectModalProps { isOpen: boolean; onClose: () => void; onSuccessfulPair: () => void }
export const ConnectModal: React.FC<ConnectModalProps> = ({ isOpen, onClose, onSuccessfulPair }) => {
  const [otpCode, setOtpCode] = useState('');
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  if (!isOpen) return null;
  const authorize = async (event: React.FormEvent) => {
    event.preventDefault(); setErrorMsg('');
    try {
      const code = normalizePairingCode(otpCode); setOtpCode(code); setIsAuthorizing(true);
      await relayClient.pair(code);
      onSuccessfulPair();
    } catch (error) { setErrorMsg(error instanceof Error ? error.message : String(error)); }
    finally { setIsAuthorizing(false); }
  };
  return <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
    <section role="dialog" aria-modal="true" aria-labelledby="pair-remote-title" className="relative w-full max-w-md rounded-2xl bg-[#0d0d12] border border-[#e5b364]/30 p-6 shadow-2xl space-y-6">
      <button type="button" aria-label="Close pairing" onClick={() => { if (isAuthorizing) relayClient.disconnect(); onClose(); }} className="absolute top-4 right-4 p-1.5 rounded-lg text-[#8e887d] hover:text-white"><X className="w-5 h-5" /></button>
      <header className="space-y-2 text-center"><ShieldCheck className="w-7 h-7 mx-auto text-[#e5b364]" /><h2 id="pair-remote-title" className="text-xl font-semibold text-[#f0ebe1]">Link Your Mobile Remote</h2><p className="text-xs text-[#8e887d]">Enter the active code from desktop Settings → Connections &amp; Network. Connection completes only after authenticated encrypted history arrives.</p></header>
      <form onSubmit={authorize} className="space-y-4">
        <label className="block text-center text-xs text-[#8e887d] font-mono" htmlFor="desktop-pairing-code"><Key className="w-4 h-4 inline mr-1" />Desktop Pairing Code</label>
        <input id="desktop-pairing-code" autoFocus autoComplete="off" spellCheck={false} value={otpCode} onChange={e => setOtpCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12))} placeholder="GB-8492-XQPK" disabled={isAuthorizing} className="w-full text-center p-3 bg-black/60 border border-[#e5b364]/40 rounded-xl font-mono text-lg text-[#e5b364] tracking-widest" />
        {errorMsg && <p role="alert" className="text-xs text-amber-400 break-words">{errorMsg}</p>}
        <button type="submit" disabled={isAuthorizing || !otpCode} className="w-full p-3 rounded-xl bg-[#e5b364] text-[#060608] text-xs font-bold flex justify-center items-center gap-2 disabled:opacity-50">{isAuthorizing ? 'Authenticating and synchronizing…' : <>Authorize Mobile Remote<ArrowRight className="w-4 h-4" /></>}</button>
      </form>
      <p className="text-[10px] font-mono text-[#8e887d] border-t border-white/10 pt-3">History and queries use authenticated AES-GCM encryption. QR camera pairing is unavailable in this build.</p>
    </section>
  </div>;
};
