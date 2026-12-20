import {useEffect,useRef,useState} from 'react';
import type {NetworkMode,TelemetryState} from '../types';
import type {LicenseStatus,SystemTelemetry} from '@ghostbrain/shared-types';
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
const DEFAULT_DODO_CHECKOUT_URL='https://ghostbrain.kamalmoayed.workers.dev/#pricing';
const sections: [SettingsSection,string][]=[['general','General'],['appearance','Appearance'],['license','License & Plan'],['llm','AI & Performance'],['indexing','Knowledge & Indexing'],['network','Devices & Connections'],['security','Privacy & Security'],['advanced','Advanced']];
export function SettingsModal({isOpen,onClose,currentMode,currentModel,onSave,initialTab='general',themePreference,onThemeChange,onNavigate}:SettingsModalProps){
  const ref=useRef<HTMLDialogElement>(null);
  const [tab,setTab]=useState<SettingsSection>(initialTab);
  const [system,setSystem]=useState<SystemTelemetry|null>(null);
  const [hardware,setHardware]=useState<HardwareProfileView|null>(null);
  const [togglingCpu,setTogglingCpu]=useState(false);
  const [hwRefreshKey,setHwRefreshKey]=useState(0);
  const [relay,setRelay]=useState<boolean|null>(null);
  const [license,setLicense]=useState<(LicenseStatus&{effectiveTier?:string;email?:string;folderLimit?:number|null;checkoutUrl?:string})|null>(null);
  const [licenseKeyInput,setLicenseKeyInput]=useState('');
  const [activating,setActivating]=useState(false);
  const [confirmReset,setConfirmReset]=useState(false);
  const [resetting,setResetting]=useState(false);
  const [error,setError]=useState<UserSafeError|null>(null);
  const [saved,setSaved]=useState('');
  useEffect(()=>{const node=ref.current!;if(isOpen){const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;setTab(initialTab);setError(null);setSaved('');if(!node.open)node.showModal();let active=true;void Promise.all([window.ghostbrain.getSystemTelemetry(),window.ghostbrain.getRelayStatus(),window.ghostbrain.getLicenseStatus().catch(()=>null),window.ghostbrain.getHardwareProfile?.().catch(()=>null)]).then(([s,r,l,hw])=>{if(active){setSystem(s);setRelay(r.connected);setLicense(l as any);if(hw)setHardware(hw)}}).catch((err)=>active&&setError(toUserSafeError(err,'system')));return()=>{active=false;if(node.open)node.close();requestAnimationFrame(()=>{if(previous?.isConnected)previous.focus();else document.querySelector<HTMLButtonElement>('[data-destination=settings]')?.focus()})}}else if(node.open)node.close()},[isOpen,initialTab]);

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
      setSaved(`License activated: ${(updated as any).effectiveTier||updated.tier}`);
    }catch(err:any){
      setError(toUserSafeError(err,'license'));
    }finally{
      setActivating(false);
    }
  };

  const activeTierLabel=license?.effectiveTier||(license?.status==='active'?license.tier:'FREE_STARTER');
  const rawCheckoutUrl=license?.checkoutUrl||DEFAULT_DODO_CHECKOUT_URL;
  const checkoutUrl=rawCheckoutUrl.includes('/buy/ghostbrain-pro')?DEFAULT_DODO_CHECKOUT_URL:rawCheckoutUrl;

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
      setConfirmReset(false);
      setSaved('Application data reset to clean state. Reloading workspace…');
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
      {tab==='general'&&<section><h2>General</h2><p>Choose how you work with GhostBrain.</p><div className="gb-settings-card"><h3>Application behavior</h3><p>Start on login, minimize to tray and notification preferences are not configurable through this build’s settings service.</p></div><div className="gb-settings-card"><h3>Application information</h3><p>GhostBrain Desktop · local-first workspace.</p><p>Active plan tier: <strong>{activeTierLabel}</strong></p></div></section>}
      {tab==='appearance'&&<section><h2>Appearance</h2><p>Theme changes save automatically on this computer.</p><div className="gb-settings-card"><h3>Color theme</h3><div className="gb-theme-choices">{(['dark','light','system'] as const).map(value=><Button variant="secondary" key={value} aria-pressed={themePreference===value} onClick={()=>{if(onThemeChange(value)){setError(null);setSaved('Theme saved.')}else{setSaved('');setError(toUserSafeError('EACCES','files'))}}}>{value[0].toUpperCase()+value.slice(1)}</Button>)}</div></div><div className="gb-settings-card"><h3>Accessibility</h3><p>Controls retain visible keyboard focus. Reduced-motion styling follows your operating system preference. Additional density and font-size preferences are not available.</p></div></section>}
      {tab==='license'&&<section><h2>License &amp; Plan</h2><p>100% offline Ed25519 cryptographic entitlement verification.</p>
        <div className="gb-settings-card">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:'1rem',flexWrap:'wrap'}}>
            <div>
              <h3>Current Tier: {activeTierLabel}</h3>
              <p className="gb-muted">
                {activeTierLabel==='FREE_STARTER'
                  ?'Free Starter tier is limited to 1 watched folder. Upgrade to unlock unlimited watched folders and remote relay features.'
                  :`Unlocked (${license?.email||'Verified holder'}) · Valid until ${license?.validUntil?new Date(license.validUntil).toLocaleDateString():'Perpetual'}`}
              </p>
            </div>
            <Badge tone={activeTierLabel==='FREE_STARTER'?undefined:'success'}>
              {activeTierLabel==='FREE_STARTER'?'Free Starter (1 Folder)':'Active License'}
            </Badge>
          </div>
          <div style={{marginTop:'1rem',display:'flex',gap:'0.75rem',flexWrap:'wrap'}}>
            <Button onClick={handleUpgradeClick}>
              Upgrade
            </Button>
          </div>
        </div>
        <div className="gb-settings-card">
          <h3>Activate License Key</h3>
          <p>Paste your offline Ed25519 token (<code>GB1.&lt;payload&gt;.&lt;signature&gt;</code>) issued after checkout.</p>
          <div style={{display:'grid',gap:'0.75rem',marginTop:'0.75rem'}}>
            <Input
              id="settings-license-key-input"
              label="License key"
              value={licenseKeyInput}
              onChange={e=>setLicenseKeyInput(e.target.value)}
              placeholder="GB1.eyJ0aWVyIjoiUEVSU09OQUwi..."
              spellCheck={false}
            />
            <div>
              <Button variant="secondary" disabled={activating||!licenseKeyInput.trim()} onClick={()=>void handleActivateLicense()}>
                {activating?'Verifying…':'Activate Key'}
              </Button>
            </div>
          </div>
        </div>
      </section>}
      {tab==='llm'&&<section><h2>AI &amp; Performance</h2><p>Choose Mid, High, or Max for local answers. Your PC’s recommended tier keeps 2.0 GB of RAM free for Windows.</p><ModelSetupPanel refreshKey={hwRefreshKey} onChanged={()=>onSave(currentMode,currentModel)}/><div className="gb-settings-grid"><div className="gb-settings-card"><h3>Detected memory</h3><p>{system?`${(system.totalRamMB/1024).toFixed(1)} GB total · ${(system.freeRamMB/1024).toFixed(1)} GB free at last check`:'Unavailable'}</p></div><div className="gb-settings-card"><h3>Compute mode</h3><p>{hardware?(hardware.isCpuOnly?(hardware.forceCpuOnly?'CPU-only (forced for testing)':'CPU-only'):`${hardware.gpu.devices[0]||'Dedicated GPU'} (${Math.round(hardware.dedicatedVramMB/1024)} GB VRAM)`):'Managed by local worker'}</p></div></div></section>}
      {(tab==='indexing'||tab==='search')&&<section><h2>Knowledge &amp; Indexing</h2><div className="gb-settings-card"><h3>Source monitoring</h3><p>Manage real folders, re-indexing and the global watcher from My Knowledge.</p><Button variant="secondary" onClick={()=>onNavigate('knowledge')}>Manage knowledge</Button></div><div className="gb-settings-card"><h3>Search style</h3><p>The current search service uses hybrid retrieval. Balanced, Exact Words and Meaning presets have no verified mapping and are unavailable.</p><p>Exclusions editing and watcher timing are not exposed through the current bridge.</p></div></section>}
      {tab==='network'&&<section><h2>Devices &amp; Connections</h2><div className="gb-settings-card"><h3>Relay transport</h3><p>{relay===null?'Status unavailable':relay?'Connected at last check':'Disconnected at last check'}.</p><Button variant="secondary" onClick={()=>onNavigate('devices')}>Manage authorized devices</Button></div></section>}
      {tab==='security'&&<section><h2>Privacy &amp; Security</h2><div className="gb-settings-grid"><div className="gb-settings-card"><h3>Local knowledge storage</h3><p>Knowledge is indexed on the desktop. Removing an index does not delete the original files.</p></div><div className="gb-settings-card"><h3>Offline Entitlement</h3><p>Licenses are verified locally using Ed25519 signatures without phoning home.</p></div></div><Button variant="secondary" onClick={()=>onNavigate('devices')}>Review device authorization</Button></section>}
      {tab==='advanced'&&<section><h2>Advanced &amp; Diagnostics</h2><div className="gb-settings-card"><h3>Detected hardware</h3><p>CPU: {system?.cpuModel||'Unavailable'}</p><p>Logical cores: {system?.cpuCores??'Unavailable'}</p><p>Platform: {system?`${system.platform} · ${system.arch}`:'Unavailable'}</p><p>Recommended tier: <strong>{hardware?hardware.recommendedTier:'MID'}</strong></p></div><div className="gb-settings-card"><h3>Developer Benchmarking</h3><label style={{display:'flex',alignItems:'center',gap:'0.65rem',cursor:togglingCpu?'wait':'pointer'}}><input type="checkbox" checked={Boolean(hardware?.forceCpuOnly)} disabled={togglingCpu||!window.ghostbrain?.setForceCpuOnly} onChange={e=>void handleToggleForceCpu(e.target.checked)}/><span><strong>Force CPU-Only Mode</strong></span></label><p className="gb-muted" style={{marginTop:'0.4rem'}}>Simulates a CPU-only office laptop by disabling GPU acceleration and recalculating your recommended model tier. Saved locally across restarts.</p></div><div className="gb-settings-card"><h3>Entitlement &amp; Support</h3><p>Current plan tier: <strong>{activeTierLabel}</strong> ({license?.folderLimit?`${license.folderLimit} watched folder limit`:'Unlimited watched folders'}).</p><Button variant="secondary" onClick={()=>setTab('license')}>Open License &amp; Plan</Button></div><div className="gb-settings-card"><h3>Reset Application Data</h3><p>Purge all chat history, indexed document chunks, and connected folder paths to return GhostBrain to a clean first-run state. Your original files on disk and downloaded GGUF models are preserved.</p>{!confirmReset?<Button variant="secondary" onClick={()=>setConfirmReset(true)}>Reset App Data…</Button>:<div style={{display:'flex',gap:'0.75rem',flexWrap:'wrap',marginTop:'0.5rem'}}><Button disabled={resetting} onClick={()=>void handleResetAppData()}>{resetting?'Resetting…':'Confirm Clean Reset'}</Button><Button variant="secondary" disabled={resetting} onClick={()=>setConfirmReset(false)}>Cancel</Button></div>}</div></section>}
    </main></div>
  </dialog>;
}
