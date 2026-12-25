/**
 * Reliable cross-context clipboard copy for Electron renderer (works under sandbox: true).
 * Order: native Electron main-process clipboard IPC -> Async Clipboard API -> execCommand fallback.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  // 1. Native Electron main-process clipboard.writeText via preload IPC (most reliable under sandbox: true)
  try {
    const bridge = (window as unknown as { ghostbrain?: { copyText?: (val: string) => Promise<unknown> | unknown } })
      .ghostbrain;
    if (typeof bridge?.copyText === 'function') {
      const result = await bridge.copyText(text);
      if (result !== false) {
        return true;
      }
    }
  } catch {
    // Fall through to browser clipboard APIs
  }

  // 2. Standard Async Clipboard API
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea fallback
  }

  // 3. Legacy hidden textarea + document.execCommand('copy') fallback
  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
