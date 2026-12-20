export interface RemoteStatusDisplay {
 badge: string;
 label: string;
 tone: 'connected' | 'connecting' | 'offline' | 'revoked' | 'unpaired';
}

export function getRemoteStatusDisplay(state: {
 status: 'disconnected' | 'connecting' | 'handshaking' | 'connected' | 'error';
 paired: boolean;
 revoked?: boolean;
}): RemoteStatusDisplay {
 if (state.revoked) {
  return { badge: 'Revoked', label: 'Access revoked — pair again', tone: 'revoked' };
 }
 if (state.status === 'connected') {
  return { badge: 'Connected', label: 'Desktop connected', tone: 'connected' };
 }
 if (state.status === 'handshaking') {
  return { badge: 'Verifying E2EE…', label: 'Verifying end-to-end encryption…', tone: 'connecting' };
 }
 if (state.status === 'connecting') {
  return { badge: 'Connecting…', label: 'Connecting to desktop…', tone: 'connecting' };
 }
 if (state.paired) {
  return {
   badge: 'PC Offline · Retrying',
   label: state.status === 'error' ? 'Connection interrupted — retrying' : 'PC offline — retrying automatically',
   tone: 'offline'
  };
 }
 return { badge: 'Not Paired', label: 'Not paired', tone: 'unpaired' };
}

export function connectionMessage(error:unknown):string {
 const text=String(error instanceof Error?error.message:error||'');
 if(/WebCrypto|Unrecognized name|algorithm.*not supported/i.test(text))return 'This browser lacks required cryptography support. The desktop connection is unavailable in this browser.';
 if(/offline|disconnected|Target peer/i.test(text))return 'Your GhostBrain desktop is currently offline. Ensure GhostBrain is running on your PC with "Relay transport: Connected".';
 if(/revoked/i.test(text))return 'Desktop authorization was revoked. Request a new invitation from your desktop.';
 if(/expir/i.test(text))return 'The desktop rejected the invitation. It may be invalid, expired or already used. Request a fresh invitation on your desktop.';
 if(/complete GB|invalid.*code/i.test(text))return 'Enter the complete pairing code shown by your desktop.';
 if(/not configured/i.test(text))return 'This companion has no configured relay. Remote access is unavailable.';
 if(/proof|signature|cryptograph|fingerprint/i.test(text))return 'The desktop identity could not be verified. Pairing remains blocked; do not share sensitive information.';
 if(/timed out|timeout/i.test(text))return 'The desktop did not complete the connection. Check that it is running and reachable, then retry.';
 return 'The desktop connection could not complete. Check the desktop and network, then retry.';
}
export function citationName(citation:any):string {
 const raw=[citation?.relPath,citation?.file,citation?.docPath].find(value=>typeof value==='string'&&value.trim());
 return raw?raw.replace(/\\/g,'/').split('/').filter(Boolean).pop()||'Desktop source':'Desktop source';
}
export const QUICK_NOTE_PREFIX = '[[GHOSTBRAIN_NOTE]]';

export function formatQuickNotePayload(title: string, body: string): string {
 return `${QUICK_NOTE_PREFIX}${JSON.stringify({
  title: title.trim() || 'Quick Note',
  body: body.trim()
 })}`;
}

export function readableRemoteMessage(content:string,citations:any[]=[]):string {
 if(content.trimStart().startsWith(QUICK_NOTE_PREFIX)){
  const raw=content.trimStart().slice(QUICK_NOTE_PREFIX.length).trim();
  try{
   const parsed=JSON.parse(raw);
   const title=String(parsed?.title||'Quick Note').trim();
   const body=String(parsed?.body||'').trim();
   return body?`Note to PC: ${title} — ${body}`:`Note to PC: ${title}`;
  }catch{
   return `Note to PC: ${raw}`;
  }
 }
 if(!content.startsWith('[GhostBrain Fast Search Results - Vault Search]'))return content;
 let value=content.replace('[GhostBrain Fast Search Results - Vault Search]\n','Local search results\n');
 value=value.replace(/^.*<!--\s*FILE:.*$/gm,'').replace(/^\s*PAGE:\s*\d+\s*(?:-->)?\s*$/gm,'');
 for(const citation of citations){const raw=citation?.relPath||citation?.docPath||citation?.file;if(typeof raw==='string'&&raw)value=value.split(raw).join(citationName(citation))}
 return value;
}
