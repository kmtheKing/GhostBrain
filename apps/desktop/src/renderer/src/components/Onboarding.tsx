import {useCallback,useEffect,useState} from 'react';
import type {LicenseStatus,SystemTelemetry} from '@ghostbrain/shared-types';
import {Alert, Badge, Button, Input, Progress} from '../../../../../web/src/ui';
import {Brand} from '../../../../../web/src/ui/Brand';
import {ModelSetupPanel} from './ModelSetupPanel';
import {UserErrorBanner} from './UserErrorBanner';
import {toUserSafeError,type UserSafeError} from '../errors';
import type {HardwareProfileView} from '../env';
import './settings.css';

type Step='welcome'|'system'|'ai'|'knowledge'|'ready';
const steps:Step[]=['welcome','system','ai','knowledge','ready'];
const titles:Record<Step,string>={welcome:'Welcome',system:'System check',ai:'AI setup',knowledge:'Add knowledge',ready:'Review'};
function formatPlanTier(raw?:string|null):string{
  if(!raw||raw==='FREE_STARTER')return 'Free Starter';
  if(raw==='PERSONAL')return 'Personal';
  if(raw==='PRO')return 'Pro';
  if(raw==='CLOUD+')return 'Cloud+';
  if(raw==='CLINIC'||raw==='TEAM')return raw==='CLINIC'?'Clinic':'Team';
  return raw.replace(/_/g,' ').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
}
export function shouldShowOnboarding(
  folders:number|Array<{absPath?:string;path?:string}>,
  modelReady:boolean,
  installedModels:string[]
):boolean{
  try{
    if(localStorage.getItem('ghostbrain_onboarding_complete')==='1')return false;
    if(localStorage.getItem('ghostbrain_onboarding_step'))return true;
  }catch{return true}
  const customFolderCount=Array.isArray(folders)
    ?folders.filter(f=>!/[\\/]Welcome-Workspace$/i.test(String(f?.absPath||f?.path||''))).length
    :folders;
  if(modelReady||installedModels.length>0||customFolderCount>0)return false;
  return true;
}
interface Props{folders:number;modelReady:boolean;installedModels:string[];onComplete:()=>void}
export function Onboarding({onComplete}:Props){
  const [step,setStep]=useState<Step>(()=>{try{const value=localStorage.getItem('ghostbrain_onboarding_step') as Step;return steps.includes(value)?value:'welcome'}catch{return 'welcome'}});
  const [system,setSystem]=useState<SystemTelemetry|null>(null);
  const [hardware,setHardware]=useState<HardwareProfileView|null>(null);
  const [folders,setFolders]=useState<number|null>(null);
  const [license,setLicense]=useState<(LicenseStatus&{effectiveTier?:string;email?:string;folderLimit?:number|null;checkoutUrl?:string})|null>(null);
  const [showKeyInput,setShowKeyInput]=useState(false);
  const [licenseKey,setLicenseKey]=useState('');
  const [licenseSuccess,setLicenseSuccess]=useState('');
  const [busy,setBusy]=useState(false);
  const [checking,setChecking]=useState(false);
  const [error,setError]=useState<UserSafeError|null>(null);
  const [progress,setProgress]=useState<any>(null);
  const index=steps.indexOf(step);
  const refresh=useCallback(async()=>{const [sys,sources,lic,hw]=await Promise.all([window.ghostbrain.getSystemTelemetry(),window.ghostbrain.listFolders(),window.ghostbrain.getLicenseStatus().catch(()=>null),window.ghostbrain.getHardwareProfile?.().catch(()=>null)]);setSystem(sys);setFolders(sources.length);setLicense(lic as any);if(hw)setHardware(hw);return {sys,sources,lic,hw}},[]);
  useEffect(()=>{setChecking(true);void refresh().catch((err)=>setError(toUserSafeError(err,'system'))).finally(()=>setChecking(false))},[step,refresh]);
  useEffect(()=>{const unsub=window.ghostbrain.onRagIndexProgress?.(setProgress);return()=>unsub?.()},[]);
  const go=(value:Step)=>{try{localStorage.setItem('ghostbrain_onboarding_step',value);setError(null);setStep(value)}catch(err){setError(toUserSafeError(err,'system'))}};
  const addFolder=async()=>{setBusy(true);setError(null);setProgress(null);try{const folder=await window.ghostbrain.addFolder();if(folder)await refresh()}catch(err:any){setError(toUserSafeError(err,'files'))}finally{setBusy(false);setProgress(null)}};
  const handleActivateLicense=async()=>{
    if(!licenseKey.trim())return;
    setBusy(true);
    setError(null);
    setLicenseSuccess('');
    try{
      await window.ghostbrain.activateLicense(licenseKey.trim());
      const updated=await window.ghostbrain.getLicenseStatus();
      setLicense(updated as any);
      setLicenseKey('');
      setLicenseSuccess(`License activated: ${formatPlanTier((updated as any).effectiveTier||updated.tier)}`);
    }catch(err:any){
      setError(toUserSafeError(err,'license'));
    }finally{
      setBusy(false);
    }
  };
  const finish=async()=>{
    setBusy(true);
    setError(null);
    try{
      await refresh().catch(()=>{});
      localStorage.setItem('ghostbrain_onboarding_complete','1');
      localStorage.removeItem('ghostbrain_onboarding_step');
      onComplete();
    }catch(err){
      setError(toUserSafeError(err,'system'));
    }finally{
      setBusy(false);
    }
  };
  const activeTierLabel=formatPlanTier(license?.effectiveTier||(license?.status==='active'?license.tier:null));
  return <div className="gb-standalone-setup gb-ui" data-purpose="standalone-onboarding" aria-labelledby="onboarding-title"><section className="gb-onboarding">
    <aside className="gb-onboarding-rail"><Brand kind="lockup"/><ol>{steps.map((item,i)=><li key={item} aria-current={item===step?'step':undefined}><span>{i+1}</span>{titles[item]}</li>)}</ol><p>Your place in setup is saved on this computer. Models and sources are checked again when needed.</p></aside>
    <main className="gb-onboarding-main"><header><Badge>GhostBrain setup</Badge><span className="gb-code">Step {index+1} of {steps.length}</span></header>{error&&<UserErrorBanner error={error} onAction={()=>{setError(null);setChecking(true);void refresh().catch(err=>setError(toUserSafeError(err,'system'))).finally(()=>setChecking(false))}} onDismiss={()=>setError(null)}/>}{licenseSuccess&&<Alert title="License verified" tone="success">{licenseSuccess}</Alert>}
      <div className="gb-onboarding-content">
      {step==='welcome'&&<>
        <h1 id="onboarding-title">Your knowledge.<br/>Your AI.</h1>
        <p>Search local files and use a supported local model for answers. Choose what becomes searchable. Current plan: <strong>{activeTierLabel}</strong>.</p>
        <div className="gb-settings-card" style={{marginBottom:'1rem'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:'0.75rem'}}>
            <span>Have a license key?</span>
            <Button variant="ghost" onClick={()=>setShowKeyInput(v=>!v)} aria-expanded={showKeyInput}>
              {showKeyInput?'Hide license key':'Have a license key?'}
            </Button>
          </div>
          {showKeyInput&&(
            <div style={{marginTop:'0.75rem',display:'grid',gap:'0.75rem'}}>
              <Input
                id="onboarding-license-key"
                label="Offline license key (starts with GB1…)"
                value={licenseKey}
                onChange={e=>setLicenseKey(e.target.value)}
                placeholder="GB1.eyJ0aWVyIjoiUEVSU09OQUwi..."
                spellCheck={false}
              />
              <div>
                <Button variant="secondary" disabled={busy||!licenseKey.trim()} onClick={()=>void handleActivateLicense()}>
                  Activate license
                </Button>
              </div>
            </div>
          )}
        </div>
        <Button onClick={()=>go('system')}>Get started</Button>
      </>}
      {step==='system'&&<><h1 id="onboarding-title">Check this computer</h1><p>GhostBrain detects your PC’s memory, CPU cores, and dedicated GPU while keeping a 2.0 GB reserve free for Windows.</p><div className="gb-check-grid"><div><span>CPU</span><strong>{hardware?.cpuModel||system?.cpuModel||'Unavailable'} ({hardware?.cpuCores||system?.cpuCores||'?'} cores)</strong></div><div><span>Memory</span><strong>{system?`${(system.totalRamMB/1024).toFixed(1)} GB total · ${(system.freeRamMB/1024).toFixed(1)} GB free`:'Unavailable'}</strong></div><div><span>Graphics</span><strong>{hardware?(hardware.isCpuOnly?'CPU-only mode':`${hardware.gpu.devices[0]||'Dedicated GPU'} (${Math.round(hardware.dedicatedVramMB/1024)} GB VRAM)`):'Checking'}</strong></div><div><span>Recommended tier</span><strong>{hardware?`${hardware.recommendedTier==='MAX'?'Max':hardware.recommendedTier==='HIGH'?'High':'Mid'} (Recommended for your PC)`:'Mid'}</strong></div></div></>}
      {step==='ai'&&<><h1 id="onboarding-title">Choose your local AI tier</h1><p>All three tiers run 100% offline. Pick the tier recommended for your PC, or choose another anytime.</p><ModelSetupPanel compact onChanged={()=>{void refresh().catch((err)=>setError(toUserSafeError(err,'system')))}}/></>}
      {step==='knowledge'&&<><h1 id="onboarding-title">Connect your knowledge</h1><p>{folders?`${folders} folder${folders===1?'':'s'} configured. Review indexing results in My Knowledge.`:'Add a folder for local search, or continue without knowledge sources.'}</p><Button disabled={busy} onClick={()=>void addFolder()}>Add folder</Button>{busy&&<div className="gb-setup-progress"><Progress label="Indexing selected folder" value={progress?.total>0?Math.round(((progress.indexed||0)+(progress.skipped||0))/progress.total*100):undefined}/></div>}<p>Free Starter tier includes 1 watched folder. Upgrade your license in Settings to watch unlimited folders.</p></>}
      {step==='ready'&&<><h1 id="onboarding-title">You’re all set.</h1><p>Explore your private workspace right away. Search works immediately on your local files, and you can choose or switch local AI models anytime in Settings.</p><div className="gb-ready-checks"><span>{checking?'Checking local AI…':system?.isModelOnline?'Local AI: ready':'Local AI: add anytime (search ready)'}</span><span>Knowledge folders: {folders??'Checking…'}</span><span>Current plan: {activeTierLabel}</span></div><Button variant="primary" data-purpose="open-ghostbrain-btn" disabled={busy||checking} onClick={()=>void finish()}>Open GhostBrain</Button><p>Optional phone access can be paired anytime in Connected Devices.</p></>}
      </div>
      {step!=='welcome'&&<footer className="gb-onboarding-actions"><Button variant="secondary" disabled={busy} onClick={()=>go(steps[index-1])}>Back</Button>{step!=='ready'&&<Button variant="primary" disabled={busy||checking} onClick={()=>go(steps[index+1])}>{step==='knowledge'&&!folders?'Skip for now':'Continue'}</Button>}</footer>}
    </main></section></div>;
}
