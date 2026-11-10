import {useCallback, useEffect, useRef, useState} from 'react';
import type {ModelCatalogItem, SystemTelemetry} from '@ghostbrain/shared-types';
import {Alert, Badge, Button, Dialog, Progress} from '../../../../../web/src/ui';

export function ModelSetupPanel({onChanged, compact=false}:{onChanged?:()=>void;compact?:boolean}) {
  const [catalog,setCatalog]=useState<ModelCatalogItem[]>([]);
  const [system,setSystem]=useState<SystemTelemetry|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState('');
  const [progress,setProgress]=useState<any>(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [remove,setRemove]=useState<ModelCatalogItem|null>(null);
  const deletingRef=useRef(false);
  const refresh=useCallback(async()=>{
    const [models,telemetry]=await Promise.all([window.ghostbrain.getModelCatalog?.(),window.ghostbrain.getSystemTelemetry()]);
    if(!models)throw Error('Catalog unavailable');
    setCatalog(models);setSystem(telemetry);setLoading(false);
  },[]);
  useEffect(()=>{void refresh().catch(()=>{setLoading(false);setError('Model status could not be read. Refresh to try again.')});const unsub=window.ghostbrain.onModelInstallProgress?.(setProgress);return()=>unsub?.()},[refresh]);
  const perform=async(name:string,operation:()=>Promise<any>)=>{
    setBusy(name);setError('');setNotice('');setProgress(null);
    try{
      const result=await operation();
      if(result?.success===false)throw Error(result?.error || 'Operation failed');
      await refresh();
      onChanged?.();
      setNotice(result?.warning || 'Model status updated. Local runtime is active.');
    }
    catch(err: any){
      setError(err?.message || 'Model setup did not complete. Check memory and system headroom, then retry.');
      await refresh().catch(()=>{});
    }
    finally{setBusy('');setProgress(null);}
  };
  const [isDeleting, setIsDeleting] = useState(false);
  const visible=compact?catalog.filter(item=>item.isInstalled||item.isRecommended||item.hasPartial):catalog;
  const isLoaded=(item: ModelCatalogItem)=>Boolean(system?.isModelOnline && (system?.activeModelName === item.name || system?.activeModelName === item.id));

  return <div className="gb-model-setup">
    <div className="gb-settings-card">
      <div className="gb-row">
        <h3>Local model status</h3>
        <Badge tone={system?.isModelOnline?'success':'warning'}>
          {loading?'Checking':system?.isModelOnline?`Ready (${system?.activeModelName || 'Loaded'})`:'Not ready'}
        </Badge>
      </div>
      <p>{system?.isModelOnline?`Active model verified in memory: ${system?.activeModelName || 'Local LLM'}.`:'No loaded model has been verified. Stored weights alone do not establish readiness.'}</p>
      <div className="gb-row">
        <Button variant="secondary" disabled={!!busy||isDeleting} onClick={()=>{setError('');void refresh().catch(()=>setError('Model status could not be read. Try again.'))}}>Refresh model status</Button>
        <Button variant="secondary" disabled={!!busy||isDeleting} onClick={()=>void perform('custom',async()=>{const selected=await window.ghostbrain.selectModelFile();return {success:true,cancelled:!selected}})}>Browse and load GGUF</Button>
      </div>
    </div>
    {error&&<Alert title="Model setup needs attention" tone="error">{error}</Alert>}
    {notice&&<p role="status">{notice}</p>}
    {(busy||catalog.some(item=>item.isDownloading))&&<div className="gb-settings-card">{progress?<Progress label={progress.status==='verifying'?`Verifying SHA-256 checksum for ${progress.modelName}…`:progress.status==='activating'?`Activating ${progress.modelName} in memory…`:`Downloading ${progress.modelName}`} value={Number.isFinite(progress.percent)?progress.percent:undefined}/>:<p role="status">Waiting for model service status…</p>}{(progress?.modelName||catalog.find(item=>item.isDownloading)?.name)&&progress?.status!=='activating'&&<Button variant="secondary" onClick={()=>{const name=progress?.modelName||catalog.find(item=>item.isDownloading)?.name;void window.ghostbrain.cancelInstallModel?.(name).then(()=>{setNotice('Cancellation requested. Waiting for the model service.');void refresh()}).catch(()=>setError('Cancellation could not be requested. Try again.'))}}>Cancel download</Button>}</div>}
    <div className="gb-model-catalog">
      {visible.map(item=><article className="gb-settings-card" key={item.name} data-model-name={item.name}>
        <div className="gb-row">
          <h3>{item.name}</h3>
          {isLoaded(item)?<Badge tone="success">Active in Memory</Badge>:item.isRecommended?<Badge>Catalog recommendation</Badge>:null}
        </div>
        <p>{item.sizeFormatted} download · {item.quant}</p>
        <p>{isLoaded(item)?'Loaded into memory context and ready for local inference.':item.isInstalled?'Stored on this computer; click Activate to load into memory.':item.hasPartial?'Interrupted download found. Retry to resume.':'Not installed'}</p>
        <div className="gb-row">
          {item.isInstalled ? (
            <Button
              variant={isLoaded(item)?'secondary':'primary'}
              disabled={!!busy||isDeleting||isLoaded(item)}
              onClick={()=>void perform(item.name, async()=>{
                const res = await window.ghostbrain.activateModel!(item.name);
                if (res?.success === false) throw new Error(res?.error || 'Failed to activate model');
                return res;
              })}
            >
              {isLoaded(item)?'Active in Memory':'Activate (Load into Memory)'}
            </Button>
          ) : (
            <Button
              disabled={!!busy||isDeleting||!!item.isDownloading||!item.downloadUrl}
              onClick={()=>void perform(item.name,()=>window.ghostbrain.installModel!(item.name))}
            >
              {item.hasPartial?'Resume download':'Install model'}
            </Button>
          )}
          {(item.isInstalled||item.hasPartial)&&<Button variant="secondary" disabled={!!busy||isDeleting||!!item.isDownloading} onClick={()=>setRemove(item)}>Remove model files</Button>}
        </div>
      </article>)}
    </div>
    {!loading&&!visible.length&&<p>No model choices are available for this view. You can browse a custom GGUF or continue without generation.</p>}
    <p className="gb-muted">Recommendations come from the existing catalog. Free disk space and download-size headroom are not verified by this bridge.</p>
    <Dialog open={!!remove} onClose={()=>{if(!busy&&!isDeleting&&!deletingRef.current)setRemove(null)}} title="Remove model files?" description="This removes managed model weights and partial downloads. It does not remove your knowledge or conversations."><div className="gb-row"><Button variant="secondary" disabled={!!busy||isDeleting} onClick={()=>setRemove(null)}>Keep model</Button><Button variant="danger" disabled={!!busy||isDeleting} onClick={()=>{if(remove&&!busy&&!isDeleting&&!deletingRef.current){deletingRef.current=true;setIsDeleting(true);void perform(remove.name,async()=>{try{const result=await window.ghostbrain.deleteModel!(remove.name);if(result?.success!==false)setRemove(null);return result;}finally{deletingRef.current=false;setIsDeleting(false);}});}}}>{isDeleting?'Removing model…':'Confirm remove model'}</Button></div>{error&&<p role="alert">{error}</p>}</Dialog>
  </div>;
}
