import {useEffect,useRef,useState} from 'react';
import {
  ShieldCheck,
  HardDrive,
  FileText,
  MessageSquare,
  Save,
  EyeOff,
  WifiOff,
  Smartphone,
  Lock,
  Trash2,
  FolderOpen,
  Database,
  CheckCircle2,
  Sun,
  Moon,
  Monitor,
  Check,
  ExternalLink,
  KeyRound,
  Info,
  Tablet,
  Laptop,
  History,
  Copy
} from 'lucide-react';
import { copyTextToClipboard } from '../lib/clipboard';
import type {NetworkMode,TelemetryState} from '../types';
import type {LicenseStatus,PairedDeviceRecord,SystemTelemetry,WatchedFolder} from '@ghostbrain/shared-types';
import {Alert,Badge,Button,Input} from '../../../../../web/src/ui';
import {Brand} from '../../../../../web/src/ui/Brand';
import {ModelSetupPanel} from './ModelSetupPanel';
import {UserErrorBanner} from './UserErrorBanner';
import {toUserSafeError,type UserSafeError} from '../errors';
import type {HardwareProfileView} from '../env';
import './settings.css';

export type SettingsSection='general'|'appearance'|'license'|'network'|'llm'|'search'|'security'|'indexing'|'advanced';
export type ThemePreference='dark'|'light'|'system';
interface SettingsModalProps {
  isOpen:boolean;onClose:()=>void;currentMode:NetworkMode;currentModel:string;
  onSave:(mode:NetworkMode,model:string)=>void;telemetry?:TelemetryState;initialTab?:SettingsSection;
  themePreference:ThemePreference;onThemeChange:(theme:ThemePreference)=>boolean;
  onNavigate:(destination:'knowledge'|'devices')=>void;
}
type DeviceHistoryItem = {
  id: string;
  name?: string;
  kind?: string;
  type?: string;
  status?: string;
  connectionType?: string;
  isOnline?: boolean;
  revoked?: boolean;
  createdAt?: number | string;
  connectedAt?: number | string;
  lastPingAt?: number | string;
  lastSeenAt?: number | string;
  revokedAt?: number | string;
};
type CapturedKnowledgeItem = {
  id?: string;
  fileName?: string;
  name?: string;
  path?: string;
  relPath?: string;
  folder?: string;
  timestamp?: number | string;
  createdAt?: number | string;
  capturedAt?: number | string;
  deviceName?: string;
};
function formatTimestamp(raw?: number | string): string {
  if (raw === undefined || raw === null || raw === '') return 'Unavailable';
  const date = new Date(raw);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : 'Unavailable';
}
function getDeviceStatusMeta(device: DeviceHistoryItem): {
  label: string;
  tone: 'success' | 'warning' | undefined;
  rank: number;
  isRevoked: boolean;
} {
  if (device.revoked || device.status === 'revoked') {
    return { label: 'Revoked / Previously Connected', tone: undefined, rank: 2, isRevoked: true };
  }
  const isOnline = Boolean(
    device.isOnline ||
    device.status === 'active' ||
    device.status === 'syncing' ||
    device.connectionType?.includes('Connected')
  );
  if (isOnline) {
    return { label: 'Active (Online)', tone: 'success', rank: 0, isRevoked: false };
  }
  return { label: 'Inactive (Idle)', tone: 'warning', rank: 1, isRevoked: false };
}
function renderDeviceIcon(kind?: string) {
  const k = (kind || '').toLowerCase();
  if (k === 'tablet') return <Tablet size={18} aria-hidden="true" />;
  if (k === 'laptop' || k === 'desktop') return <Laptop size={18} aria-hidden="true" />;
  return <Smartphone size={18} aria-hidden="true" />;
}
function extractBasename(p?: string): string {
  if (!p) return 'Captured note';
  return p.split(/[\\/]/).filter(Boolean).pop() || p;
}

const REMOTE_TRUST_QUOTE =
  'Your computer stores and processes your knowledge. Your phone is a remote window into your desktop workspace. You control which device can connect.';
const DEFAULT_DODO_CHECKOUT_URL='https://ghostbrain.kamalmoayed.workers.dev/#pricing';
const CLAIM_PORTAL_URL='https://ghostbrain.kamalmoayed.workers.dev/claim';
function formatPlanTier(raw?:string|null):string{
  if(!raw||raw==='FREE_STARTER')return 'Free Starter';
  if(raw==='PERSONAL'||raw==='PERSONAL_PRO')return 'Personal Pro';
  if(raw==='CLOUD+'||raw==='CLOUD_PLUS')return 'Cloud+';
  if(raw==='CLINIC')return 'Clinic Air-Gap';
  return raw.replace(/_/g,' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
}
const sections: [SettingsSection,string][]=[['general','General'],['appearance','Appearance'],['license','License & Plan'],['llm','AI & Performance'],['indexing','Knowledge & Indexing'],['network','Devices & Connections'],['security','Privacy & Security'],['advanced','Advanced']];
export function SettingsModal({isOpen,onClose,currentMode,currentModel,onSave,initialTab='general',themePreference,onThemeChange,onNavigate}:SettingsModalProps){
  const ref=useRef<HTMLDialogElement>(null);
  const [tab,setTab]=useState<SettingsSection>(initialTab);
  const [system,setSystem]=useState<SystemTelemetry|null>(null);
  const [hardware,setHardware]=useState<HardwareProfileView|null>(null);
  const [togglingCpu,setTogglingCpu]=useState(false);
  const [hwRefreshKey,setHwRefreshKey]=useState(0);
  const [relay,setRelay]=useState<boolean|null>(null);
  const [relayPeers,setRelayPeers]=useState<number>(0);
  const [watchedFolders,setWatchedFolders]=useState<WatchedFolder[]|null>(null);
  const [pairedDevices,setPairedDevices]=useState<PairedDeviceRecord[]|null>(null);
  const [deviceHistory,setDeviceHistory]=useState<DeviceHistoryItem[]|null>(null);
  const [capturedItems,setCapturedItems]=useState<CapturedKnowledgeItem[]|null>(null);
  const [revokingId,setRevokingId]=useState<string>('');
  const [copiedPathKey,setCopiedPathKey]=useState<string>('');
  const [license,setLicense]=useState<(LicenseStatus&{effectiveTier?:string;email?:string;folderLimit?:number|null;checkoutUrl?:string})|null>(null);
  const [licenseKeyInput,setLicenseKeyInput]=useState('');
  const [activating,setActivating]=useState(false);
  const [confirmReset,setConfirmReset]=useState(false);
  const [resetting,setResetting]=useState(false);
  const [error,setError]=useState<UserSafeError|null>(null);
  const [saved,setSaved]=useState('');

  const loadDeviceHistory=async()=>{
    const bridge=window.ghostbrain as any;
    let rawHistory:any=null;
    if(bridge?.getDeviceHistory){
      rawHistory=await bridge.getDeviceHistory().catch(()=>null);
    }
    if(rawHistory&&typeof rawHistory==='object'&&!Array.isArray(rawHistory)){
      const list=Array.isArray(rawHistory.devices)?rawHistory.devices:[];
      const captured=Array.isArray(rawHistory.capturedItems)?rawHistory.capturedItems:[];
      setDeviceHistory(list);
      setPairedDevices(list);
      setCapturedItems(captured);
      return;
    }
    if(Array.isArray(rawHistory)){
      setDeviceHistory(rawHistory);
      setPairedDevices(rawHistory);
      setCapturedItems([]);
      return;
    }
    const fallbackDevices=bridge?.listDevices
      ?await bridge.listDevices().catch(()=>null)
      :await window.ghostbrain.listPairedDevices?.().catch(()=>null);
    if(Array.isArray(fallbackDevices)){
      setDeviceHistory(fallbackDevices);
      setPairedDevices(fallbackDevices);
    }else{
      setDeviceHistory([]);
    }
    const files=await window.ghostbrain.listWorkspaceFiles?.().catch(()=>null);
    if(Array.isArray(files)){
      const notes=files
        .filter((f:any)=>/^Quick-Note-/i.test(String(f?.name||extractBasename(f?.path))))
        .map((f:any)=>({
          id:f.path,
          fileName:f.name||extractBasename(f.path),
          path:f.path,
          relPath:f.relPath,
          timestamp:f.modifiedAt||f.mtimeMs
        }));
      setCapturedItems(notes);
    }else{
      setCapturedItems([]);
    }
  };

  useEffect(()=>{const node=ref.current!;if(isOpen){const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;setTab(initialTab);setError(null);setSaved('');if(!node.open)node.showModal();let active=true;void Promise.all([window.ghostbrain.getSystemTelemetry(),window.ghostbrain.getRelayStatus(),window.ghostbrain.getLicenseStatus().catch(()=>null),window.ghostbrain.getHardwareProfile?.().catch(()=>null),window.ghostbrain.listFolders?.().catch(()=>null)??Promise.resolve(null),loadDeviceHistory().catch(()=>null)]).then(([s,r,l,hw,folders])=>{if(active){setSystem(s);setRelay(r.connected);setRelayPeers(Number(r.peersCount||0));setLicense(l as any);if(hw)setHardware(hw);if(Array.isArray(folders))setWatchedFolders(folders)}}).catch((err)=>active&&setError(toUserSafeError(err,'system')));return()=>{active=false;if(node.open)node.close();requestAnimationFrame(()=>{if(previous?.isConnected)previous.focus();else document.querySelector<HTMLButtonElement>('[data-destination=settings]')?.focus()})}}else if(node.open)node.close()},[isOpen,initialTab]);

  const handleRevokeDevice=async(deviceId:string)=>{
    if(!window.ghostbrain?.revokePairedDevice||revokingId)return;
    setRevokingId(deviceId);
    setError(null);
    setSaved('');
    try{
      const ok=await window.ghostbrain.revokePairedDevice(deviceId);
      if(!ok)throw new Error('Revoke failed');
      await loadDeviceHistory();
      setSaved('Device access revoked immediately.');
    }catch(err){
      setError(toUserSafeError(err,'relay'));
    }finally{
      setRevokingId('');
    }
  };

  const handleCopyPath=async(key:string,value:string)=>{
    if(await copyTextToClipboard(value)){
      setCopiedPathKey(key);
      setTimeout(()=>setCopiedPathKey(curr=>curr===key?'':curr),2000);
    }
  };

  const handleToggleForceCpu=async(nextEnabled:boolean)=>{
    if(!window.ghostbrain?.setForceCpuOnly)return;
    setTogglingCpu(true);
    setError(null);
    setSaved('');
    try{
      const updated=await window.ghostbrain.setForceCpuOnly(nextEnabled);
      setHardware(updated);
      setHwRefreshKey(k=>k+1);
      setSaved(nextEnabled?'Force CPU-Only Mode enabled. Hardware recommendations recalculated.':'Force CPU-Only Mode disabled. Hardware acceleration re-evaluated.');
    }catch(err){
      setError(toUserSafeError(err,'system'));
    }finally{
      setTogglingCpu(false);
    }
  };

  const handleActivateLicense=async()=>{
    if(!licenseKeyInput.trim())return;
    setActivating(true);
    setError(null);
    setSaved('');
    try{
      await window.ghostbrain.activateLicense(licenseKeyInput.trim());
      const updated=await window.ghostbrain.getLicenseStatus();
      setLicense(updated as any);
      setLicenseKeyInput('');
      setSaved(`License activated: ${formatPlanTier((updated as any).effectiveTier||updated.tier)}`);
    }catch(err:any){
      setError(toUserSafeError(err,'license'));
    }finally{
      setActivating(false);
    }
  };

  const rawTier=license?.effectiveTier||(license?.status==='active'?license.tier:'FREE_STARTER');
  const isFreeStarter=!rawTier||rawTier==='FREE_STARTER';
  const activeTierLabel=formatPlanTier(rawTier);
  const rawCheckoutUrl=license?.checkoutUrl||DEFAULT_DODO_CHECKOUT_URL;
  const checkoutUrl=rawCheckoutUrl.includes('/buy/ghostbrain-pro')?DEFAULT_DODO_CHECKOUT_URL:rawCheckoutUrl;
  const folderAllowanceLabel=license?.folderLimit
    ?`${license.folderLimit} watched folder${license.folderLimit===1?'':'s'}`
    :isFreeStarter
    ?'1 watched folder'
    :'Unlimited folders';
  const totalIndexedChunks=(watchedFolders||[]).reduce((sum,f)=>sum+Number(f.chunkCount||0),0);
  const activePairedDevices=(pairedDevices||[]).filter(d=>d.status!=='revoked');
  const liveConnectedPeers=Math.max(relayPeers,activePairedDevices.filter(d=>d.status==='active'||d.status==='syncing'||d.connectionType?.includes('Connected')).length);
  const workspaceRootPath=system?.platform==='darwin'
    ?'~/Library/Application Support/GhostBrain'
    :system?.platform==='linux'
    ?'~/.config/GhostBrain'
    :'%APPDATA%\\GhostBrain';
  const localDataPath=`${workspaceRootPath}${system?.platform==='win32'||!system?.platform?'\\data':'/data'}`;

  const handleOpenClaimPortal=()=>{
    setError(null);
    setSaved('');
    if(typeof navigator!=='undefined'&&navigator.onLine===false){
      setError(toUserSafeError('offline','relay'));
      return;
    }
    try{
      const opened=window.open(CLAIM_PORTAL_URL,'_blank','noopener,noreferrer');
      if(!opened){
        setError(toUserSafeError('popup blocked','unknown'));
      }else{
        setSaved('Opened GhostBrain Key Retrieval (/claim) in your browser.');
      }
    }catch(err){
      setError(toUserSafeError(err,'unknown'));
    }
  };

  const handleUpgradeClick=()=>{
    setError(null);
    setSaved('');
    if(typeof navigator!=='undefined'&&navigator.onLine===false){
      setError(toUserSafeError('offline','relay'));
      return;
    }
    try{
      const opened=window.open(checkoutUrl,'_blank','noopener,noreferrer');
      if(!opened){
        setError(toUserSafeError('popup blocked','unknown'));
      }else{
        setSaved('Opened GhostBrain Pricing & Checkout in your browser. Paste your GB1 license key below once issued.');
      }
    }catch(err){
      setError(toUserSafeError(err,'unknown'));
    }
  };

  const handleResetAppData=async()=>{
    setResetting(true);
    setError(null);
    setSaved('');
    try{
      if(window.ghostbrain?.resetAppData){
        await window.ghostbrain.resetAppData({keepModels:true});
      }else{
        await window.ghostbrain?.clearChatHistory?.();
      }
      try{
        localStorage.removeItem('ghostbrain_onboarding_complete');
        localStorage.setItem('ghostbrain_onboarding_step','welcome');
        for(const key of Object.keys(localStorage)){
          if(/onboarding/i.test(key)&&key!=='ghostbrain_onboarding_step'){
            localStorage.removeItem(key);
          }
        }
      }catch{}
      setConfirmReset(false);
      setSaved('Application data reset to clean state. Returning to Welcome Setup…');
      setTimeout(()=>window.location.reload(),600);
    }catch(err:any){
      setError(toUserSafeError(err,'system'));
    }finally{
      setResetting(false);
    }
  };

  return <dialog ref={ref} className="gb-settings gb-ui" aria-labelledby="settings-title" onCancel={event=>{if(event.target===event.currentTarget){event.preventDefault();onClose()}}}>
    <header className="gb-settings-header"><Brand/><div><h1 id="settings-title">Settings</h1><p className="gb-muted">Preferences and local setup</p></div><Button variant="secondary" onClick={onClose}>Back to workspace</Button></header>
    <div className="gb-settings-body"><nav className="gb-settings-nav" aria-label="Settings sections">{sections.map(([id,label])=><Button variant="ghost" key={id} aria-current={tab===id?'page':undefined} onClick={()=>{setTab(id);setSaved('');setError(null)}}>{label}</Button>)}</nav>
    <main className="gb-settings-content">{error&&<UserErrorBanner error={error} onAction={(err)=>{setError(null);if(err.code==='LICENSE_INVALID')setTab('license');}} onDismiss={()=>setError(null)}/>}{saved&&<Alert title="Updated" tone="success">{saved}</Alert>}
      {tab==='general'&&<section data-purpose="settings-general-tab">
        <div className="gb-privacy-hero">
          <div className="gb-privacy-hero-title">
            <span className="gb-privacy-shield is-brand" aria-hidden="true"><Info size={20}/></span>
            <div>
              <h2>General</h2>
              <p>Overview of your GhostBrain Desktop workspace and local environment.</p>
            </div>
          </div>
          <Badge>v0.1.2</Badge>
        </div>

        <div className="gb-privacy-stats">
          <div className="gb-privacy-stat">
            <span>App version</span>
            <strong>0.1.2</strong>
            <small>GhostBrain Desktop</small>
          </div>
          <div className="gb-privacy-stat">
            <span>Current plan</span>
            <strong>{activeTierLabel}</strong>
            <small>{folderAllowanceLabel}</small>
          </div>
          <div className="gb-privacy-stat">
            <span>Watched folders</span>
            <strong>{watchedFolders===null?'—':watchedFolders.length.toLocaleString()}</strong>
            <small>{watchedFolders===null?'Checking…':`${totalIndexedChunks.toLocaleString()} searchable sections`}</small>
          </div>
          <div className="gb-privacy-stat">
            <span>Local AI engine</span>
            <strong>{system?.isModelOnline?'Ready':'Search Only'}</strong>
            <small>{system?.isModelOnline?(system.activeModelName||'On-device model loaded'):'Download anytime in AI & Performance'}</small>
          </div>
        </div>

        <div className="gb-settings-card">
          <h3>Workspace location</h3>
          <p>All app settings, search indexes, and conversation history stay stored on this computer.</p>
          <div className="gb-privacy-path-bar">
            <HardDrive size={15} aria-hidden="true"/>
            <span>GhostBrain folder:</span>
            <code>{workspaceRootPath}</code>
            <button type="button" className="gb-path-copy-btn" onClick={()=>void handleCopyPath('workspace',workspaceRootPath)}>
              {copiedPathKey==='workspace'?<><Check size={12} aria-hidden="true"/> Copied!</>:<><Copy size={12} aria-hidden="true"/> Copy</>}
            </button>
          </div>
          <div className="gb-row" style={{marginTop:'0.25rem'}}>
            <Button variant="secondary" onClick={()=>onNavigate('knowledge')}>Manage folders</Button>
            <Button variant="secondary" onClick={()=>setTab('license')}>License &amp; Plan</Button>
            <Button variant="secondary" onClick={()=>setTab('security')}>Privacy &amp; Security</Button>
          </div>
        </div>

        <div className="gb-settings-card">
          <h3>Local-first defaults</h3>
          <p>Original documents stay right where you saved them. Editing in Document Studio saves automatic <code>.bak</code> backups, and removing a folder index never deletes your files.</p>
        </div>
      </section>}
      {tab==='appearance'&&<section data-purpose="settings-appearance-tab">
        <div>
          <h2>Appearance</h2>
          <p>Choose the look that feels best on your desk. Changes apply instantly and save on this computer.</p>
        </div>
        <div className="gb-settings-card">
          <h3>Color theme</h3>
          <div className="gb-theme-card-grid gb-theme-card-grid-3" role="radiogroup" aria-label="Color theme">
            <button
              type="button"
              role="radio"
              aria-checked={themePreference==='dark'}
              className={`gb-theme-card ${themePreference==='dark'?'is-selected':''}`}
              onClick={()=>{if(onThemeChange('dark')){setError(null);setSaved('Dark theme saved.')}else{setSaved('');setError(toUserSafeError('EACCES','files'))}}}
            >
              <div className="gb-theme-preview gb-theme-preview-dark" aria-hidden="true">
                <div className="gb-tp-bar"><span className="gb-tp-dot"/><span className="gb-tp-line"/></div>
                <div className="gb-tp-body"><div className="gb-tp-side"/><div className="gb-tp-main"><span className="gb-tp-pill"/><span className="gb-tp-block"/></div></div>
              </div>
              <div className="gb-theme-card-meta">
                <div><strong><Moon size={15} aria-hidden="true"/> Dark</strong><span>Calm obsidian canvas</span></div>
                {themePreference==='dark'&&<span className="gb-theme-check" aria-hidden="true"><Check size={14}/></span>}
              </div>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={themePreference==='light'}
              className={`gb-theme-card ${themePreference==='light'?'is-selected':''}`}
              onClick={()=>{if(onThemeChange('light')){setError(null);setSaved('Light theme saved.')}else{setSaved('');setError(toUserSafeError('EACCES','files'))}}}
            >
              <div className="gb-theme-preview gb-theme-preview-light" aria-hidden="true">
                <div className="gb-tp-bar"><span className="gb-tp-dot"/><span className="gb-tp-line"/></div>
                <div className="gb-tp-body"><div className="gb-tp-side"/><div className="gb-tp-main"><span className="gb-tp-pill"/><span className="gb-tp-block"/></div></div>
              </div>
              <div className="gb-theme-card-meta">
                <div><strong><Sun size={15} aria-hidden="true"/> Light</strong><span>Clean paper surface</span></div>
                {themePreference==='light'&&<span className="gb-theme-check" aria-hidden="true"><Check size={14}/></span>}
              </div>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={themePreference==='system'}
              className={`gb-theme-card ${themePreference==='system'?'is-selected':''}`}
              onClick={()=>{if(onThemeChange('system')){setError(null);setSaved('System theme saved.')}else{setSaved('');setError(toUserSafeError('EACCES','files'))}}}
            >
              <div className="gb-theme-preview gb-theme-preview-split" aria-hidden="true">
                <div className="gb-tp-split-half gb-theme-preview-dark"/>
                <div className="gb-tp-split-half gb-theme-preview-light"/>
              </div>
              <div className="gb-theme-card-meta">
                <div><strong><Monitor size={15} aria-hidden="true"/> System</strong><span>Matches your OS setting</span></div>
                {themePreference==='system'&&<span className="gb-theme-check" aria-hidden="true"><Check size={14}/></span>}
              </div>
            </button>
          </div>
        </div>
        <div className="gb-settings-card">
          <h3>Comfort &amp; accessibility</h3>
          <p>Buttons and inputs preserve clear keyboard focus outlines, and animations automatically respect your operating system’s reduced-motion setting.</p>
        </div>
      </section>}
      {tab==='license'&&<section data-purpose="settings-license-tab">
        <div>
          <h2>License &amp; Plan</h2>
          <p>One-time offline activation. Your license stays verified right on this computer with zero phone-home check-ins.</p>
        </div>

        <div className="gb-settings-card">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:'1rem',flexWrap:'wrap'}}>
            <div style={{display:'grid',gap:'6px'}}>
              <div style={{display:'flex',alignItems:'center',gap:'10px',flexWrap:'wrap'}}>
                <h3 style={{margin:0}}>{activeTierLabel}</h3>
                <Badge tone={isFreeStarter?undefined:'success'}>
                  {isFreeStarter?'Free Starter':'Active'}
                </Badge>
              </div>
              <p className="gb-muted" style={{margin:0}}>
                {isFreeStarter
                  ?'Includes 1 watched folder and full local search & editing. Upgrade anytime for unlimited folders and encrypted mobile access.'
                  :`Licensed to ${license?.email||'Verified owner'} · ${license?.validUntil?`Valid until ${new Date(license.validUntil).toLocaleDateString()}`:'Perpetual license'}`}
              </p>
            </div>
          </div>

          <div className="gb-privacy-stats gb-plan-stats">
            <div className="gb-privacy-stat">
              <span>Plan</span>
              <strong>{activeTierLabel}</strong>
              <small>{isFreeStarter?'Upgradeable anytime':'Verified offline'}</small>
            </div>
            <div className="gb-privacy-stat">
              <span>Folder allowance</span>
              <strong>{folderAllowanceLabel}</strong>
              <small>{watchedFolders===null?'Checking…':`${watchedFolders.length} currently connected`}</small>
            </div>
            <div className="gb-privacy-stat">
              <span>Expiry</span>
              <strong>{isFreeStarter?'Never':license?.validUntil?new Date(license.validUntil).toLocaleDateString():'Perpetual'}</strong>
              <small>Works 100% offline</small>
            </div>
          </div>

          <div className="gb-row">
            <Button onClick={handleUpgradeClick}>
              {isFreeStarter?'Upgrade Plan':'View Plans'} <ExternalLink size={14} aria-hidden="true"/>
            </Button>
          </div>
        </div>

        <div className="gb-settings-card gb-key-guide-card">
          <h3><span className="gb-privacy-inline-heading"><KeyRound size={16} aria-hidden="true"/> Where to find your license key after purchase</span></h3>
          <ol className="gb-key-steps">
            <li>
              <span className="gb-key-step-num">1</span>
              <span>Immediately after checkout, your browser redirects to <code>ghostbrain.kamalmoayed.workers.dev/claim</code> where your key is ready to copy or download as a <code>.txt</code> backup (no waiting for email).</span>
            </li>
            <li>
              <span className="gb-key-step-num">2</span>
              <span>If you closed the browser tab, find your <strong>Payment ID</strong> in your payment receipt email and enter it at <code>ghostbrain.kamalmoayed.workers.dev/claim</code> to retrieve your key anytime.</span>
            </li>
            <li>
              <span className="gb-key-step-num">3</span>
              <span>Paste your key below and click <strong>Activate</strong> — works 100% offline.</span>
            </li>
          </ol>
        </div>

        <div className="gb-settings-card">
          <h3>Activate License Key</h3>
          <p>Paste the key you copied from checkout (starts with <code>GB1.</code>).</p>
          <div style={{display:'grid',gap:'0.75rem',marginTop:'0.25rem'}}>
            <Input
              id="settings-license-key-input"
              label="License key"
              value={licenseKeyInput}
              onChange={e=>setLicenseKeyInput(e.target.value)}
              placeholder="GB1.eyJ0aWVyIjoiUEVSU09OQUwi..."
              spellCheck={false}
            />
            <div className="gb-row">
              <Button variant="primary" disabled={activating||!licenseKeyInput.trim()} onClick={()=>void handleActivateLicense()}>
                {activating?'Activating…':'Activate'}
              </Button>
              <Button variant="secondary" onClick={handleOpenClaimPortal}>
                Retrieve Key at /claim
              </Button>
            </div>
          </div>
        </div>
      </section>}
      {tab==='llm'&&<section><h2>AI &amp; Performance</h2><p>Choose Mid, High, or Max for local answers. Your PC’s recommended tier keeps 2.0 GB of RAM free for Windows.</p><ModelSetupPanel refreshKey={hwRefreshKey} onChanged={()=>onSave(currentMode,currentModel)}/><div className="gb-settings-grid"><div className="gb-settings-card"><h3>Detected memory</h3><p>{system?`${(system.totalRamMB/1024).toFixed(1)} GB total · ${(system.freeRamMB/1024).toFixed(1)} GB free at last check`:'Unavailable'}</p></div><div className="gb-settings-card"><h3>Compute mode</h3><p>{hardware?(hardware.isCpuOnly?(hardware.forceCpuOnly?'CPU-only (forced for testing)':'CPU-only'):`${hardware.gpu.devices[0]||'Dedicated GPU'} (${Math.round(hardware.dedicatedVramMB/1024)} GB VRAM)`):'Managed by local worker'}</p></div></div></section>}
      {(tab==='indexing'||tab==='search')&&<section><h2>Knowledge &amp; Indexing</h2><div className="gb-settings-card"><h3>Source monitoring</h3><p>Manage real folders, re-indexing and the global watcher from My Knowledge.</p><Button variant="secondary" onClick={()=>onNavigate('knowledge')}>Manage knowledge</Button></div><div className="gb-settings-card"><h3>Search style</h3><p>The current search service uses hybrid retrieval. Balanced, Exact Words and Meaning presets have no verified mapping and are unavailable.</p><p>Exclusions editing and watcher timing are not exposed through the current bridge.</p></div></section>}
      {tab==='network'&&(()=>{
        const sortedDevices=[...(deviceHistory||[])].sort((a,b)=>getDeviceStatusMeta(a).rank-getDeviceStatusMeta(b).rank);
        const onlineCount=sortedDevices.filter(d=>getDeviceStatusMeta(d).rank===0).length;
        const idleCount=sortedDevices.filter(d=>getDeviceStatusMeta(d).rank===1).length;
        const revokedCount=sortedDevices.filter(d=>getDeviceStatusMeta(d).isRevoked).length;
        const capturedList=capturedItems||[];
        return <section data-purpose="settings-devices-tab">
          <div className="gb-privacy-hero">
            <div className="gb-privacy-hero-title">
              <span className="gb-privacy-shield is-brand" aria-hidden="true"><Smartphone size={20}/></span>
              <div>
                <h2>Devices &amp; Connections</h2>
                <p>View every device ever paired with this desktop, revoke access anytime, and see notes sent from your phone.</p>
              </div>
            </div>
            <Button variant="primary" onClick={()=>onNavigate('devices')}>
              Connect My Phone
            </Button>
          </div>

          <blockquote className="gb-remote-quote-callout" data-purpose="settings-remote-trust-quote">
            <ShieldCheck size={18} aria-hidden="true"/>
            <p>“{REMOTE_TRUST_QUOTE}”</p>
          </blockquote>

          <div className="gb-privacy-stats">
            <div className="gb-privacy-stat is-accent">
              <span>Active (Online)</span>
              <strong>{deviceHistory===null?'—':onlineCount}</strong>
              <small>{relay?'Remote Connectivity Service on':'Offline right now'}</small>
            </div>
            <div className="gb-privacy-stat">
              <span>Inactive (Idle)</span>
              <strong>{deviceHistory===null?'—':idleCount}</strong>
              <small>Paired, not connected</small>
            </div>
            <div className="gb-privacy-stat">
              <span>Revoked / History</span>
              <strong>{deviceHistory===null?'—':revokedCount}</strong>
              <small>Previously connected</small>
            </div>
            <div className="gb-privacy-stat">
              <span>Added by devices</span>
              <strong>{capturedItems===null?'—':capturedList.length}</strong>
              <small>Notes saved locally</small>
            </div>
          </div>

          <div className="gb-settings-card" data-purpose="device-history-card">
            <div className="gb-row">
              <h3><span className="gb-privacy-inline-heading"><History size={16} aria-hidden="true"/> All Connected &amp; Previously Connected Devices</span></h3>
              <Badge tone={relay&&onlineCount>0?'success':undefined}>
                {relay===null?'Checking link…':relay&&onlineCount>0?'Private · Phone Linked':'Private · Offline'}
              </Badge>
            </div>
            {deviceHistory===null?(
              <p className="gb-muted" role="status">Loading device history…</p>
            ):sortedDevices.length===0?(
              <div className="gb-empty-inline">
                <strong>No devices paired yet</strong>
                <p>Pair your phone from Connected Devices by scanning a QR code. Every connected and revoked device will appear here.</p>
              </div>
            ):(
              <div className="gb-device-history-list">
                {sortedDevices.map(device=>{
                  const meta=getDeviceStatusMeta(device);
                  const deviceType=device.kind||device.type||'device';
                  const lastSeen=device.lastSeenAt||device.lastPingAt||device.revokedAt||device.connectedAt||device.createdAt;
                  const connectedDate=device.connectedAt||device.createdAt;
                  return <article key={device.id} className={`gb-device-history-row ${meta.isRevoked?'is-revoked':''}`} data-device-status={meta.isRevoked?'revoked':meta.rank===0?'active':'inactive'}>
                    <span className="gb-privacy-item-icon" aria-hidden="true">{renderDeviceIcon(deviceType)}</span>
                    <div className="gb-device-history-main">
                      <div className="gb-device-history-head">
                        <strong>{device.name||'Paired device'}</strong>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </div>
                      <div className="gb-device-history-meta">
                        <span>Type: {String(deviceType).replace(/^\w/,c=>c.toUpperCase())}</span>
                        <span>Connected: {formatTimestamp(connectedDate)}</span>
                        <span>Last seen: {formatTimestamp(lastSeen)}</span>
                      </div>
                    </div>
                    {!meta.isRevoked&&(
                      <Button
                        variant="secondary"
                        disabled={revokingId===device.id}
                        onClick={()=>void handleRevokeDevice(device.id)}
                      >
                        {revokingId===device.id?'Revoking…':'Revoke'}
                      </Button>
                    )}
                  </article>;
                })}
              </div>
            )}
          </div>

          <div className="gb-settings-card" data-purpose="device-captured-items-card">
            <div className="gb-row">
              <h3><span className="gb-privacy-inline-heading"><FileText size={16} aria-hidden="true"/> Added to Knowledge by Devices</span></h3>
              <Badge>{capturedList.length} item{capturedList.length===1?'':'s'}</Badge>
            </div>
            {capturedItems===null?(
              <p className="gb-muted" role="status">Loading captured notes…</p>
            ):capturedList.length===0?(
              <div className="gb-empty-inline">
                <strong>No notes captured from devices yet</strong>
                <p>Use <strong>“Send Note to PC”</strong> from your paired phone on <code>/remote</code> to save quick notes (such as <code>Quick-Note-*.md</code>) straight into your local knowledge folder.</p>
              </div>
            ):(
              <div className="gb-device-history-list">
                {capturedList.map((item,idx)=>{
                  const fileLabel=item.fileName||item.name||extractBasename(item.path||item.relPath);
                  const pathLabel=item.folder||item.relPath||item.path||'Local knowledge folder';
                  const ts=item.timestamp||item.capturedAt||item.createdAt;
                  return <article key={item.id||item.path||`${fileLabel}-${idx}`} className="gb-device-history-row">
                    <span className="gb-privacy-item-icon" aria-hidden="true"><FileText size={16}/></span>
                    <div className="gb-device-history-main">
                      <div className="gb-device-history-head">
                        <strong>{fileLabel}</strong>
                        {item.deviceName&&<Badge>{item.deviceName}</Badge>}
                      </div>
                      <div className="gb-device-history-meta">
                        <span title={item.path||pathLabel}>{pathLabel}</span>
                        <span>Saved: {formatTimestamp(ts)}</span>
                      </div>
                    </div>
                  </article>;
                })}
              </div>
            )}
          </div>
        </section>;
      })()}
      {tab==='security'&&<section className="gb-privacy-section" data-purpose="privacy-security-tab">
        <div className="gb-privacy-hero">
          <div className="gb-privacy-hero-title">
            <span className="gb-privacy-shield" aria-hidden="true"><ShieldCheck size={22}/></span>
            <div>
              <h2>Privacy &amp; Security</h2>
              <p>Everything stays on your device. No cloud storage, no hidden tracking, and full offline readability.</p>
            </div>
          </div>
          <Badge tone="success">
            {relay&&liveConnectedPeers>0?'Private · Phone Linked':'Local-only · Private'}
          </Badge>
        </div>

        {/* 1. Live Privacy & Local Data Summary */}
        <div className="gb-settings-card">
          <div className="gb-row">
            <h3>Live Local Data Summary</h3>
            <Badge tone="success">0 bytes uploaded to cloud</Badge>
          </div>
          <div className="gb-privacy-stats" data-purpose="privacy-live-stats">
            <div className="gb-privacy-stat">
              <span><FolderOpen size={13} aria-hidden="true"/> Watched folders</span>
              <strong>{watchedFolders===null?'—':watchedFolders.length.toLocaleString()}</strong>
              <small>Explicitly added by you</small>
            </div>
            <div className="gb-privacy-stat">
              <span><Database size={13} aria-hidden="true"/> Indexed chunks</span>
              <strong>{watchedFolders===null?'—':totalIndexedChunks.toLocaleString()}</strong>
              <small>Searchable on this PC only</small>
            </div>
            <div className="gb-privacy-stat">
              <span><Smartphone size={13} aria-hidden="true"/> Active paired devices</span>
              <strong>{pairedDevices===null?'—':activePairedDevices.length.toLocaleString()}</strong>
              <small>{liveConnectedPeers>0?`${liveConnectedPeers} linked right now`:'Remote access idle'}</small>
            </div>
            <div className="gb-privacy-stat is-accent">
              <span><Lock size={13} aria-hidden="true"/> Cloud uploads</span>
              <strong>0 bytes</strong>
              <small>Documents &amp; chats stay local</small>
            </div>
          </div>
          <div className="gb-privacy-path-bar">
            <HardDrive size={15} aria-hidden="true"/>
            <span>Local database location:</span>
            <code>{localDataPath}</code>
            <button type="button" className="gb-path-copy-btn" onClick={()=>void handleCopyPath('data',localDataPath)}>
              {copiedPathKey==='data'?<><Check size={12} aria-hidden="true"/> Copied!</>:<><Copy size={12} aria-hidden="true"/> Copy</>}
            </button>
          </div>
        </div>

        {/* 2. What Your Data Is Actually Used For */}
        <div className="gb-settings-card">
          <h3>What your data is actually used for</h3>
          <div className="gb-privacy-usage-grid">
            <article className="gb-privacy-usage-item">
              <span className="gb-privacy-item-icon" aria-hidden="true"><FileText size={16}/></span>
              <div>
                <h4>Local Documents</h4>
                <p>Indexed strictly on your PC for instant search and cited answers. Your files are never uploaded to any cloud server and never used to train AI models.</p>
              </div>
            </article>
            <article className="gb-privacy-usage-item">
              <span className="gb-privacy-item-icon" aria-hidden="true"><MessageSquare size={16}/></span>
              <div>
                <h4>Chat History &amp; Memory</h4>
                <p>Conversations are stored locally on your PC so your workspace works offline. Clear them anytime or wipe everything via Reset Application Data.</p>
              </div>
            </article>
            <article className="gb-privacy-usage-item">
              <span className="gb-privacy-item-icon" aria-hidden="true"><Save size={16}/></span>
              <div>
                <h4>Automatic .bak Backups</h4>
                <p>Before saving edits in Document Studio, GhostBrain creates a local <code>.bak</code> copy beside your file to protect against accidental data loss.</p>
              </div>
            </article>
            <article className="gb-privacy-usage-item">
              <span className="gb-privacy-item-icon" aria-hidden="true"><EyeOff size={16}/></span>
              <div>
                <h4>Zero Telemetry</h4>
                <p>No analytics SDKs, no behavioral usage tracking, no silent crash beacons, and no background tracking servers running on your computer.</p>
              </div>
            </article>
          </div>
        </div>

        {/* 3 & 4. Offline Architecture + Optional Remote Mobile Access */}
        <div className="gb-settings-grid">
          <div className="gb-settings-card">
            <div className="gb-row">
              <h3><span className="gb-privacy-inline-heading"><WifiOff size={16} aria-hidden="true"/> How GhostBrain works without internet</span></h3>
              <Badge tone="success">Airplane Mode ready</Badge>
            </div>
            <ul className="gb-privacy-checklist">
              <li>
                <CheckCircle2 size={14} aria-hidden="true"/>
                <span><strong>Local indexing &amp; hybrid search:</strong> Keyword and meaning search run inside your local database right on this device.</span>
              </li>
              <li>
                <CheckCircle2 size={14} aria-hidden="true"/>
                <span><strong>On-device AI (Qwen3.5):</strong> Local answers are generated on your own CPU or GPU using downloaded <code>Qwen3.5</code> models — internet is only needed for initial downloads or updates.</span>
              </li>
              <li>
                <CheckCircle2 size={14} aria-hidden="true"/>
                <span><strong>Offline license verification:</strong> Paid license keys are verified locally on your computer with zero phone-home DRM, so your plan works even completely offline.</span>
              </li>
            </ul>
          </div>

          <div className="gb-settings-card">
            <div className="gb-row">
              <h3><span className="gb-privacy-inline-heading"><Smartphone size={16} aria-hidden="true"/> Optional remote mobile access (/remote)</span></h3>
              <Badge tone={activePairedDevices.length>0?'success':undefined}>
                {activePairedDevices.length>0?`${activePairedDevices.length} paired`:'Inactive by default'}
              </Badge>
            </div>
            <ul className="gb-privacy-checklist">
              <li>
                <CheckCircle2 size={14} aria-hidden="true"/>
                <span><strong>Inactive until you opt in:</strong> Remote access does nothing unless you explicitly scan a QR code or approve a pairing invitation.</span>
              </li>
              <li>
                <CheckCircle2 size={14} aria-hidden="true"/>
                <span><strong>Direct end-to-end encryption:</strong> Questions and answers are encrypted directly between your phone and this desktop.</span>
              </li>
              <li>
                <CheckCircle2 size={14} aria-hidden="true"/>
                <span><strong>Blind relay &amp; instant revoke:</strong> The relay only passes unreadable ciphertext and stores zero files or chats. Revoking a paired device cuts access immediately.</span>
              </li>
            </ul>
            <div>
              <Button variant="secondary" onClick={()=>onNavigate('devices')}>
                Manage paired devices
              </Button>
            </div>
          </div>
        </div>

        {/* 5. Full In-App Privacy Policy (Readable 100% Offline) */}
        <div className="gb-settings-card" data-purpose="offline-privacy-policy">
          <div className="gb-row">
            <h3>Privacy Policy (Offline Edition)</h3>
            <Badge>Readable 100% offline</Badge>
          </div>
          <p className="gb-muted">Plain-English summary of how GhostBrain Desktop handles your data. Available anytime without an internet connection.</p>

          <div className="gb-privacy-policy-list">
            <details className="gb-privacy-accordion" open>
              <summary>1. Data Ownership &amp; Local Processing</summary>
              <p>You retain 100% ownership and control over your files, folder indexes, notes, and conversations. GhostBrain processes your documents exclusively on your own computer to build search indexes, generate answers with your selected local AI model, and let you edit files in Document Studio. GhostBrain only accesses folders that you explicitly add.</p>
            </details>
            <details className="gb-privacy-accordion">
              <summary>2. Zero Cloud Storage</summary>
              <p>GhostBrain does not operate a cloud document drive or central chat archive. Neither your source files, extracted text chunks, embeddings, nor conversation histories are stored on GhostBrain servers. When optional mobile remote pairing is used, the relay transiently forwards end-to-end encrypted ciphertext between your paired devices and retains zero message or document content.</p>
            </details>
            <details className="gb-privacy-accordion">
              <summary>3. Billing Privacy</summary>
              <p>If you choose to upgrade from Free Starter, checkout happens externally in your browser through our payment processor. GhostBrain Desktop never sees, collects, or stores your credit card number or billing address. After purchase, only your signed offline license key (<code>GB1…</code>) is verified locally inside the app without continuous online check-ins.</p>
            </details>
            <details className="gb-privacy-accordion">
              <summary>4. Security Controls</summary>
              <p>The desktop interface runs in a sandboxed renderer process isolated from raw filesystem APIs. Document reads and writes are restricted strictly to your authorized folders, blocking path traversal and unsafe links. Edits create automatic local <code>.bak</code> backups before saving. Optional mobile connections require explicit pairing approval and can be revoked instantly from Connected Devices.</p>
            </details>
            <details className="gb-privacy-accordion">
              <summary>5. Right to Delete &amp; Reset App Data</summary>
              <p>You can remove individual folders from My Knowledge, delete saved conversations from the Assistant, revoke paired devices, or purge all local application data at once (chat history, indexed chunks, and watched folder links) using <strong>Reset Application Data</strong> in Advanced settings. Resetting or removing indexes never deletes your original documents on disk.</p>
              <div style={{marginTop:'0.65rem'}}>
                <Button variant="secondary" onClick={()=>setTab('advanced')}>
                  <Trash2 size={14} aria-hidden="true"/> Open Reset App Data
                </Button>
              </div>
            </details>
          </div>
        </div>
      </section>}
      {tab==='advanced'&&<section><h2>Advanced &amp; Diagnostics</h2><div className="gb-settings-card"><h3>Detected hardware</h3><p>CPU: {system?.cpuModel||'Unavailable'}</p><p>Logical cores: {system?.cpuCores??'Unavailable'}</p><p>Platform: {system?`${system.platform} · ${system.arch}`:'Unavailable'}</p><p>Recommended tier: <strong>{hardware?hardware.recommendedTier:'MID'}</strong></p></div><div className="gb-settings-card"><h3>Developer Benchmarking</h3><label style={{display:'flex',alignItems:'center',gap:'0.65rem',cursor:togglingCpu?'wait':'pointer'}}><input type="checkbox" checked={Boolean(hardware?.forceCpuOnly)} disabled={togglingCpu||!window.ghostbrain?.setForceCpuOnly} onChange={e=>void handleToggleForceCpu(e.target.checked)}/><span><strong>Force CPU-Only Mode</strong></span></label><p className="gb-muted" style={{marginTop:'0.4rem'}}>Simulates a CPU-only office laptop by disabling GPU acceleration and recalculating your recommended model tier. Saved locally across restarts.</p></div><div className="gb-settings-card"><h3>Entitlement &amp; Support</h3><p>Current plan tier: <strong>{activeTierLabel}</strong> ({license?.folderLimit?`${license.folderLimit} watched folder limit`:'Unlimited watched folders'}).</p><Button variant="secondary" onClick={()=>setTab('license')}>Open License &amp; Plan</Button></div><div className="gb-settings-card"><h3>Reset Application Data</h3><p>Purge all chat history, indexed document chunks, and connected folder paths to return GhostBrain to a clean first-run state. Your original files on disk and downloaded GGUF models are preserved.</p>{!confirmReset?<Button variant="secondary" onClick={()=>setConfirmReset(true)}>Reset App Data…</Button>:<div style={{display:'flex',gap:'0.75rem',flexWrap:'wrap',marginTop:'0.5rem'}}><Button disabled={resetting} onClick={()=>void handleResetAppData()}>{resetting?'Resetting…':'Confirm Clean Reset'}</Button><Button variant="secondary" disabled={resetting} onClick={()=>setConfirmReset(false)}>Cancel</Button></div>}</div></section>}
    </main></div>
  </dialog>;
}
