import {useCallback,useEffect,useMemo,useState} from 'react';
import {FolderOpen,Plus,RefreshCw,Pause,Play,FileText,FileSpreadsheet,BookOpen,Edit3} from 'lucide-react';
import {Badge,Button,Dialog,EmptyState,Progress} from '../../../../../web/src/ui';
import type {WatchedDirectory} from '../types';
import type {WorkspaceFileItem} from '@ghostbrain/shared-types';
import {UserErrorBanner} from './UserErrorBanner';
import {toUserSafeError,type UserSafeError} from '../errors';
import './management.css';

interface Props {
  directories:WatchedDirectory[];
  onAddDirectory:(path?:string)=>Promise<void>;
  onRemoveFolder:(id:string,path:string)=>Promise<void>;
  onReindexFolder:(path:string)=>Promise<void>;
  onOpenFile?:(path:string)=>void;
}
interface IndexProgress {current?:string;total:number;indexed:number;skipped:number;folderPath?:string;done?:boolean}

export function KnowledgeManagement({directories,onAddDirectory,onRemoveFolder,onReindexFolder,onOpenFile}:Props){
  const [paused,setPaused]=useState<boolean|null>(null),
    [progress,setProgress]=useState<IndexProgress|null>(null),
    [busy,setBusy]=useState(''),
    [error,setError]=useState<UserSafeError|null>(null),
    [remove,setRemove]=useState<WatchedDirectory|null>(null),
    [failures,setFailures]=useState<Record<string,boolean>>({}),
    [files,setFiles]=useState<WorkspaceFileItem[]>([]),
    [fileFilter,setFileFilter]=useState<'all'|'docx'|'pdf'|'excel'>('all');

  const refreshFiles=useCallback(async()=>{
    if(window.ghostbrain?.listWorkspaceFiles){
      try{
        const list=await window.ghostbrain.listWorkspaceFiles();
        if(Array.isArray(list))setFiles(list);
      }catch{}
    }
  },[]);

  useEffect(()=>{
    let live=true;
    const update=(s:{isPaused:boolean})=>{if(live)setPaused(s.isPaused)};
    void window.ghostbrain?.getIndexStatus().then(update).catch(()=>{if(live)setPaused(null)});
    void refreshFiles();
    const a=window.ghostbrain?.onIndexStatus(update);
    const b=window.ghostbrain?.onRagIndexProgress?.(p=>{if(live){setProgress(p);if(p?.done)void refreshFiles()}});
    return()=>{live=false;a?.();b?.()};
  },[refreshFiles,directories.length]);

  const perform=async(key:string,fn:()=>Promise<void>)=>{
    setBusy(key);setError(null);
    try{await fn();await refreshFiles();return true}
    catch(err:any){setError(toUserSafeError(err,'files'));return false}
    finally{setBusy('')}
  };

  const reindex=async(folder:WatchedDirectory)=>{
    const ok=await perform('reindex:'+folder.id,()=>onReindexFolder(folder.path));
    setFailures(prev=>({...prev,[folder.id]:!ok}));
    setProgress(prev=>prev?.folderPath===folder.path?{...prev,done:true}:prev);
  };

  const pause=()=>void perform('pause',async()=>{
    if(paused===null||!window.ghostbrain)throw Error('Unavailable');
    if(!await window.ghostbrain.pauseIndexing(!paused))throw Error('Failed');
    setPaused((await window.ghostbrain.getIndexStatus()).isPaused);
  });

  const total=directories.reduce((sum,f)=>sum+f.chunks,0);
  const active=progress&&!progress.done&&progress.total>0&&progress.indexed+progress.skipped<progress.total;

  const filteredFiles=useMemo(()=>{
    return files.filter(f=>{
      if(fileFilter==='docx')return f.ext==='.docx';
      if(fileFilter==='pdf')return f.ext==='.pdf';
      if(fileFilter==='excel')return f.ext==='.xlsx'||f.ext==='.xlsb'||f.ext==='.xls';
      return true;
    });
  },[files,fileFilter]);

  return <section className="gb-destination gb-management gb-knowledge" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const droppedPath=(e.dataTransfer.files?.[0] as any)?.path;if(droppedPath){void perform('add',()=>onAddDirectory(droppedPath))}else{setError(toUserSafeError('EACCES','files'))}}}>
    <header><div><h1>Your knowledge, organized.</h1><p>Choose what GhostBrain can search. Original files stay on your device.</p></div><Button disabled={!!busy||!window.ghostbrain} onClick={()=>void perform('add',()=>onAddDirectory())}><Plus size={16}/>Add folder</Button></header>
    <div className="gb-management-summary"><div><span>Connected folders</span><strong>{directories.length}</strong></div><div><span>Searchable sections</span><strong>{total.toLocaleString()}</strong></div><div><span>Folder monitoring</span><strong>{paused===null?'Status unavailable':paused?'Paused':'Enabled'}</strong></div></div>
    <div className="gb-management-toolbar"><h2>Connected sources</h2><Button variant="secondary" disabled={!!busy||paused===null} onClick={pause}>{paused?<Play size={16}/>:<Pause size={16}/>} {paused?'Resume watching':'Pause watching'}</Button></div>
    {error&&<UserErrorBanner error={error} onAction={()=>{setError(null);void perform('add',()=>onAddDirectory())}} onDismiss={()=>setError(null)}/>}
    {active&&<Progress label="Indexing source" value={Math.min(100,((progress.indexed+progress.skipped)/progress.total)*100)}/>}
    {!directories.length?<EmptyState title="No knowledge sources" action={<Button disabled={!!busy||!window.ghostbrain} onClick={()=>void perform('add',()=>onAddDirectory())}>Add your first folder</Button>}>Connect a folder to make its supported files searchable.</EmptyState>:<div className="gb-source-list">{directories.map(folder=>{
      const state=failures[folder.id]?'Re-index failed':busy==='reindex:'+folder.id?'Indexing':active&&progress.folderPath===folder.path?'Indexing':folder.chunks?'Searchable':'No indexed sections';
      return <article key={folder.id} className="gb-source-card"><div className="gb-source-icon"><FolderOpen size={20}/></div><div className="gb-source-main"><h2>{folder.path.split(/[\\/]/).pop()||'Folder'}</h2><div className="gb-source-meta"><span>{folder.chunks.toLocaleString()} searchable sections</span><span className={failures[folder.id]?'gb-error':''}>{state}</span></div><details className="gb-source-location"><summary>Source location</summary><p>{folder.path}</p></details></div><div className="gb-source-actions"><Button variant="secondary" disabled={!!busy} onClick={()=>void reindex(folder)}><RefreshCw size={14}/>Re-index</Button><Button variant="secondary" disabled={!!busy} onClick={()=>{setError(null);setRemove(folder)}}>Remove</Button></div></article>;
    })}</div>}

    {/* Built-in Office & Document Addons Suite */}
    <div className="gb-management-toolbar">
      <h2>Office &amp; Document Addons (.docx, .pdf, .xlsx, .xlsb)</h2>
      <div className="gb-row">
        <Badge tone="success">Word .DOCX Addon Active</Badge>
        <Badge tone="success">PDF .PDF Addon Active</Badge>
        <Badge tone="success">Excel .XLSX / .XLSB Addon Active</Badge>
      </div>
    </div>

    {files.length>0&&(
      <div className="gb-addon-workspace-explorer">
        <div className="gb-row">
          <Button variant={fileFilter==='all'?'primary':'secondary'} onClick={()=>setFileFilter('all')}>All files ({files.length})</Button>
          <Button variant={fileFilter==='docx'?'primary':'secondary'} onClick={()=>setFileFilter('docx')}><FileText size={14}/> Word (.docx)</Button>
          <Button variant={fileFilter==='pdf'?'primary':'secondary'} onClick={()=>setFileFilter('pdf')}><BookOpen size={14}/> PDF (.pdf)</Button>
          <Button variant={fileFilter==='excel'?'primary':'secondary'} onClick={()=>setFileFilter('excel')}><FileSpreadsheet size={14}/> Excel (.xlsx / .xlsb)</Button>
        </div>
        <div className="gb-source-list">
          {filteredFiles.slice(0,25).map(file=>(
            <article key={file.path} className="gb-source-card">
              <div className="gb-source-icon">
                {(file.ext==='.xlsx'||file.ext==='.xlsb'||file.ext==='.xls')?<FileSpreadsheet size={18}/>:file.ext==='.pdf'?<BookOpen size={18}/>:<FileText size={18}/>}
              </div>
              <div className="gb-source-main">
                <h2>{file.name||file.relPath}</h2>
                <div className="gb-source-meta">
                  <span>{file.relPath}</span>
                  <span>{(file.size/1024).toFixed(1)} KB</span>
                  <Badge>{(file.ext||'.file').slice(1).toUpperCase()}</Badge>
                </div>
              </div>
              <div className="gb-source-actions">
                <Button variant="secondary" onClick={()=>onOpenFile?.(file.path)}>
                  <Edit3 size={14}/> View &amp; Edit
                </Button>
              </div>
            </article>
          ))}
        </div>
      </div>
    )}

    <p className="gb-management-note">Built-in Office Addons let you view and edit .docx, .pdf, .xlsx, and .xlsb files directly in their native formats. Background Markdown indexing is maintained transparently for the AI assistant only.</p>
    <Dialog open={!!remove} onClose={()=>{if(!busy)setRemove(null)}} title="Remove from My Knowledge?" description="GhostBrain will stop watching this folder and remove its indexed content. Original files are not deleted."><div className="gb-row"><Button variant="secondary" disabled={!!busy} onClick={()=>setRemove(null)}>Keep source</Button><Button variant="danger" disabled={!!busy} onClick={()=>{if(remove)void perform('remove',()=>onRemoveFolder(remove.id,remove.path)).then(ok=>{if(ok)setRemove(null)})}}>Remove index</Button></div>{error&&<UserErrorBanner error={error} onDismiss={()=>setError(null)}/>}</Dialog>
  </section>;
}
