import {ConnectedDevices} from './components/ConnectedDevices';
import { NavigationSidebar, type Destination } from './components/NavigationSidebar';
import { ContextPanel, type SourcePreview } from './components/ContextPanel';
import { RecentActivity } from './components/RecentActivity';
import { KnowledgeManagement } from './components/KnowledgeManagement';
import { AiModelsView } from './components/AiModelsView';
import { PrivacyDashboard } from './components/PrivacyDashboard';
import { Button, IconButton, EmptyState, Badge } from '../../../../web/src/ui';
import { PanelRight } from 'lucide-react';
import './shell.css';
import { useState, useEffect, useCallback, useRef } from 'react';
import type { NetworkMode, WatchedDirectory, TelemetryState, PairedClient } from './types';
import { TitleBar } from './components/TitleBar';
import { MainSearchArea } from './components/MainSearchArea';
import { StatusBar } from './components/StatusBar';
import { SettingsModal, type ThemePreference, type SettingsSection } from './components/SettingsModal';
import { Onboarding, shouldShowOnboarding } from './components/Onboarding';
import { ErrorBoundary } from './components/ErrorBoundary';
import { UserErrorBanner } from './components/UserErrorBanner';
import { toUserSafeError, type UserSafeError } from './errors';
import type { CitationTarget } from './components/MessageContent';

export function App() {
  const [destination,setDestination]=useState<Destination>('assistant');
  const [sidebarCollapsed,setSidebarCollapsed]=useState(window.innerWidth<960);
  const [contextOpen,setContextOpen]=useState(false);
  const sourceRequest=useRef(0);
  const sourceTrigger=useRef<HTMLElement|null>(null);
  const closeContext=()=>{sourceRequest.current++;setContextOpen(false);setSourcePreview(null);if(sourceTrigger.current?.isConnected)sourceTrigger.current.focus()};
  useEffect(()=>{const toggle=(event:KeyboardEvent)=>{if(event.defaultPrevented||event.altKey||!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='b')return;if(event.target instanceof Element&&event.target.closest('input,textarea,select,[contenteditable="true"]'))return;event.preventDefault();setSidebarCollapsed(value=>!value)};window.addEventListener('keydown',toggle);return()=>window.removeEventListener('keydown',toggle)},[]);

  const [lastResponseMs, setLastResponseMs] = useState(0);
  const [relayConnected, setRelayConnected] = useState(false);
  const [relayPeersCount, setRelayPeersCount] = useState(0);
  const [telemetryChecked, setTelemetryChecked] = useState(false);
  const [sourcePreview, setSourcePreview] = useState<SourcePreview | null>(null);
  const [themePreference, setThemePreference] = useState<ThemePreference>(() => {
    try { const value=localStorage.getItem('ghostbrain_theme'); return value==='light'||value==='system'?value:'dark'; }
    catch { return 'dark'; }
  });
  const [systemDark,setSystemDark]=useState(()=>window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(()=>{const media=window.matchMedia('(prefers-color-scheme: dark)');const update=()=>setSystemDark(media.matches);media.addEventListener('change',update);return()=>media.removeEventListener('change',update)},[]);
  const theme=themePreference==='system'?(systemDark?'dark':'light'):themePreference;
  const setTheme=(value:ThemePreference):boolean=>{try{localStorage.setItem('ghostbrain_theme',value);setThemePreference(value);void window.ghostbrain?.recordActivity?.({category:'system',title:`Theme switched to ${value[0].toUpperCase()+value.slice(1)}`,detail:'Saved locally on this computer'}).catch(()=>{});return true}catch{return false}};
  const [setupState,setSetupState]=useState<'checking'|'setup'|'workspace'>(()=>{
    try{return localStorage.getItem('ghostbrain_onboarding_complete')==='1'?'workspace':'checking'}
    catch{return 'checking'}
  });
  useEffect(()=>{
    let active=true;
    void Promise.all([window.ghostbrain?.listFolders(),window.ghostbrain?.getSystemTelemetry()])
      .then(([folders,sys])=>{
        if(!active)return;
        if(folders&&sys){
          const show=shouldShowOnboarding(folders,Boolean(sys.isModelOnline),sys.installedModels||[]);
          setSetupState(show?'setup':'workspace');
        }else{
          setSetupState('workspace');
        }
      })
      .catch(()=>{if(active)setSetupState('workspace')});
    return()=>{active=false};
  },[]);
  const [networkMode] = useState<NetworkMode>('cloud-relay');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [appError, setAppError] = useState<UserSafeError | null>(null);

  useEffect(() => {
    const refreshRelay = async () => {
      try {
        const status = await window.ghostbrain?.getRelayStatus();
        setRelayConnected(Boolean(status?.connected));
        setRelayPeersCount(Number(status?.peersCount || 0));
      } catch (error) {
        setRelayConnected(false);
        setRelayPeersCount(0);
        console.error('Relay status:', error);
      }
    };
    void refreshRelay();
    const timer = setInterval(refreshRelay, 3000);
    const unsubscribe = window.ghostbrain?.onChatDone(done => setLastResponseMs(done.latencyMs));
    return () => { clearInterval(timer); unsubscribe?.(); };
  }, []);

  useEffect(()=>{if(destination!=='assistant'||isSettingsOpen){sourceRequest.current++;setContextOpen(false);setSourcePreview(null)}},[destination,isSettingsOpen]);
  useEffect(()=>{const resize=()=>{if(window.innerWidth<960)setSidebarCollapsed(true)};window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize)},[]);
  const openSource = async (target: CitationTarget) => {
    const targetPath = typeof target === 'string' ? target : target?.path;
    const excerpt = typeof target === 'string' ? undefined : target?.excerpt;
    if(isSettingsOpen||!targetPath)return;
    if(destination!=='assistant')setDestination('assistant');
    sourceTrigger.current=document.activeElement as HTMLElement;
    const request=++sourceRequest.current;
    setContextOpen(true);setSourcePreview({path:targetPath, excerpt});
    try {
      if(!window.ghostbrain?.readRagFile)throw new Error('Unavailable');
      const file=await window.ghostbrain.readRagFile(targetPath);
      if(request===sourceRequest.current){
        setSourcePreview({
          path: file.path,
          content: file.content,
          type: file.type,
          isBinary: file.isBinary,
          sheets: file.sheets,
          sheetNames: file.sheetNames,
          pages: file.pages,
          pageCount: file.pageCount,
          rawText: file.rawText,
          htmlContent: file.htmlContent,
          excerpt
        });
      }
    } catch {
      if(request===sourceRequest.current)setSourcePreview({path:targetPath,error:'Source unavailable'});
    }
  };

  // Sync dark class on documentElement and body for Tailwind class-based dark mode
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.dataset.theme = 'dark';
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.dataset.theme = 'light';
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
  }, [theme]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 2800);
  };

  // Watched directories strictly loaded from database (zero mock data)
  const [directories, setDirectories] = useState<WatchedDirectory[]>([]);

  // Paired client list strictly loaded from relay (zero mock data)
  const [pairedClients, setPairedClients] = useState<PairedClient[]>([]);

  // System telemetry state initialized with safe defaults, updated from real OS stats
  const [telemetry, setTelemetry] = useState<TelemetryState>({
    cpuLoad: 0,
    cpuCores: 0,
    cpuModel: '',
    hostRamMB: 0,
    hostTotalRamMB: 0,
    hostUsedRamMB: 0,
    hostRamEngine: 'Node.js RSS',
    vramAllocatedGB: 0,
    vramTotalGB: 0,
    vramEngine: 'DirectML / CUDA',
    activeModel: 'None (Search Only)',
    modelQuant: 'None',
    backend: 'Offline RRF',
    contextTokens: 0,
    kvCacheMB: 0,
    isModelOnline: false,
    installedModels: []
  });

  // Reload real paired clients from database via IPC
  const reloadPairedClients = useCallback(async () => {
    if (window.ghostbrain?.listPairedDevices) {
      try {
        const devices = await window.ghostbrain.listPairedDevices();
        if (devices) {
          const mapped: PairedClient[] = devices.map((d) => ({
            id: d.id,
            name: d.name,
            ip: d.ip || '-',
            status: (d.status === 'revoked' ? 'idle' : d.status) as any,
            type: d.kind
          }));
          setPairedClients(mapped);
        }
      } catch (err) {
        console.error('Failed to load paired clients:', err);
      }
    }
  }, []);

  // Reload real folders from Electron database via IPC
  const reloadFolders = useCallback(async () => {
    if (window.ghostbrain?.listFolders) {
      try {
        const realFolders = await window.ghostbrain.listFolders();
        if (realFolders) {
          const mapped: WatchedDirectory[] = realFolders.map((f) => ({
            id: `folder-${f.id}`,
            path: f.absPath,
            status: f.isEnabled ? 'Live' : 'Idle',
            chunks: f.chunkCount || 0,
            engine: 'FTS5 + Vec'
          }));
          setDirectories(mapped);
        }
      } catch (err) {
        console.error('Failed to load folders from IPC:', err);
      }
    }
  }, []);

  // Poll real system telemetry and check local LLM sidecar health
  const refreshTelemetry = useCallback(async () => {
    let catalogModels: string[] = [];
    if (window.ghostbrain?.getModelCatalog) {
      try {
        const catalog = await window.ghostbrain.getModelCatalog();
        if (Array.isArray(catalog)) {
          catalogModels = catalog.filter((m) => m.isInstalled).map((m) => m.name);
        }
      } catch (err) {
        console.error('Failed to query model catalog:', err);
      }
    }

    if (window.ghostbrain?.getSystemTelemetry) {
      try {
        const sys = await window.ghostbrain.getSystemTelemetry();
        const combinedModels = Array.from(new Set([...(sys.installedModels || []), ...catalogModels]));
        const isOnline = Boolean(sys.isModelOnline);
        setTelemetry((prev) => ({
          ...prev,
          cpuLoad: sys.cpuLoad,
          cpuCores: sys.cpuCores,
          cpuModel: sys.cpuModel,
          hostRamMB: sys.processRssMB,
          hostTotalRamMB: sys.totalRamMB,
          hostUsedRamMB: sys.usedRamMB,
          isModelOnline: isOnline,
          installedModels: combinedModels,
          activeModel: isOnline && sys.activeModelName
            ? sys.activeModelName
            : combinedModels.length > 0
            ? (prev.activeModel.includes('None') || prev.activeModel.includes('Search Only') ? combinedModels[0] : prev.activeModel)
            : 'None (Search Only)'
        }));
        setTelemetryChecked(true);
      } catch (err) {
        console.error('Failed to query system telemetry:', err);
        setTelemetryChecked(true);
      }
    } else {
      setTelemetryChecked(true);
    }
  }, []);

  useEffect(() => {
    reloadFolders();
    reloadPairedClients();
    refreshTelemetry();

    // Poll telemetry every 3 seconds for live hardware metrics
    const interval = setInterval(refreshTelemetry, 3000);

    // Listen to indexing status updates
    let unsubIndex: (() => void) | undefined;
    if (window.ghostbrain?.onIndexStatus) {
      unsubIndex = window.ghostbrain.onIndexStatus(() => {
        reloadFolders();
      });
    }

    // Listen to folders updated notifications from Main/IPC
    let unsubFolders: (() => void) | undefined;
    if (window.ghostbrain?.onFoldersUpdated) {
      unsubFolders = window.ghostbrain.onFoldersUpdated(() => {
        reloadFolders();
      });
    }

    // Listen to RAG index progress updates to refresh chunk count on completion
    let unsubRagProg: (() => void) | undefined;
    if (window.ghostbrain?.onRagIndexProgress) {
      unsubRagProg = window.ghostbrain.onRagIndexProgress((prog: any) => {
        if (prog && prog.total > 0 && (prog.indexed + prog.skipped) >= prog.total) {
          reloadFolders();
        }
      });
    }

    // Listen to real-time paired client connection events
    let unsubDevices: (() => void) | undefined;
    if (window.ghostbrain?.onDevicesUpdated) {
      unsubDevices = window.ghostbrain.onDevicesUpdated((devices) => {
        if (devices) {
          const mapped: PairedClient[] = devices.map((d: any) => ({
            id: d.id,
            name: d.name,
            ip: d.ip || '-',
            status: (d.status === 'revoked' ? 'idle' : d.status) as any,
            type: d.kind
          }));
          setPairedClients(mapped);
          showToast('Device Approval updated.');
        }
      });
    }

    // Listen to window maximize / restore changes
    let unsubMax: (() => void) | undefined;
    if (window.ghostbrain?.onMaximizeChange) {
      unsubMax = window.ghostbrain.onMaximizeChange((isMax) => {
        setIsMaximized(isMax);
      });
    }

    return () => {
      clearInterval(interval);
      unsubIndex?.();
      unsubFolders?.();
      unsubRagProg?.();
      unsubDevices?.();
      unsubMax?.();
    };
  }, [reloadFolders, reloadPairedClients, refreshTelemetry]);

  const handleAddDirectory = async (newDir?: Partial<WatchedDirectory> | string) => {
    if (!window.ghostbrain?.addFolder) throw new Error('Desktop engine connection unavailable. Restart GhostBrain.');
    if (window.ghostbrain?.addFolder) {
      try {
        const targetPath = typeof newDir === 'string' ? newDir : newDir?.path;
        const added = await window.ghostbrain.addFolder(targetPath);
        if (added) {
          await reloadFolders();
          showToast(`Started watching ${added.absPath}`);
          return;
        }
      } catch (err) {
        console.error('Failed to add folder via IPC:', err);
        const safe = toUserSafeError(err, 'files');
        setAppError(safe);
        if (safe.code === 'LICENSE_INVALID') {
          setSettingsTab('license');
          setIsSettingsOpen(true);
        }
        throw err;
      }
    }
    return;
  };

  const handleRemoveFolder = async (id: string, folderPath: string) => {
    const numericId=Number(id.replace(/^folder-|^dir-/,''));
    if(!Number.isFinite(numericId)||!window.ghostbrain)throw new Error('Unavailable');
    if(!await window.ghostbrain.removeFolder(numericId))throw new Error('Remove failed');
    await reloadFolders();showToast('Source removed. Original files were preserved.');
  };
  const handleReindexFolder = async (folderPath: string) => {
    if(!window.ghostbrain?.reindexFolder)throw new Error('Unavailable');
    const result=await window.ghostbrain.reindexFolder(folderPath);
    if(!result.success)throw new Error('Re-index failed');
    await reloadFolders();showToast('Source re-indexed.');
  };

  const [settingsTab, setSettingsTab] = useState<SettingsSection>('general');

  const handleInstallModelFromSidebar = () => {
    setDestination('models');
  };

  const handleSaveSettings = (_newMode: NetworkMode, _newModel: string) => {
    refreshTelemetry();
    showToast('Model status refreshed.');
  };

  const totalChunks = directories.reduce((acc, curr) => acc + curr.chunks, 0);
  const isSetupComplete = setupState === 'workspace';
  const phoneLinked =
    relayConnected &&
    (relayPeersCount > 0 || pairedClients.some((c) => c.status === 'active' || c.status === 'syncing'));
  const statusModelTier = telemetry.isModelOnline
    ? telemetry.activeModel && !telemetry.activeModel.includes('None') && !telemetry.activeModel.includes('Search Only')
      ? telemetry.activeModel
      : 'Local AI'
    : 'Search Only';

  return (
    <div
      id="app-root"
      className={`${
        theme === 'dark' ? 'dark' : ''
      } gb-ui gb-desktop-shell h-screen w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-zinc-950 font-sans text-sm select-none transition-colors duration-200`}
    >
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-12 right-6 z-50 bg-slate-900/95 dark:bg-zinc-800 text-white dark:text-zinc-100 text-xs px-4 py-2 rounded-xl shadow-xl border border-slate-700/80 backdrop-blur-md animate-in fade-in slide-in-from-top-2 flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
          <span>{toastMessage}</span>
        </div>
      )}

      {!window.ghostbrain && (
        <UserErrorBanner
          error={{
            code: 'UNKNOWN_ERROR',
            userMessage: 'GhostBrain needs to restart to reconnect to its local engine. Your files and conversations are safe.',
            actionLabel: 'Reload View',
            retryable: true
          }}
          onAction={() => window.location.reload()}
        />
      )}
      {appError && (
        <div style={{ padding: '0 1rem' }}>
          <UserErrorBanner
            error={appError}
            onAction={(err) => {
              setAppError(null);
              if (err.code === 'LICENSE_INVALID') {
                setSettingsTab('license');
                setIsSettingsOpen(true);
              } else {
                setDestination('knowledge');
              }
            }}
            onDismiss={() => setAppError(null)}
          />
        </div>
      )}
      {/* Top TitleBar spanning full width */}
      <TitleBar
        theme={theme}
        setTheme={setTheme}
        networkMode={networkMode}
        relayConnected={relayConnected}
        phoneLinked={phoneLinked}
        isMaximized={isMaximized}
        onOpenSettings={() => {
          setSettingsTab('general');
          setIsSettingsOpen(true);
        }}
        onMinimize={() => {
          if (window.ghostbrain?.minimizeWindow) {
            window.ghostbrain.minimizeWindow();
          } else {
            showToast('Desktop engine connection unavailable.');
          }
        }}
        onMaximize={() => {
          if (window.ghostbrain?.maximizeWindow) {
            window.ghostbrain.maximizeWindow();
          }

        }}
        onClose={() => {
          if (window.ghostbrain?.closeWindow) {
            window.ghostbrain.closeWindow();
          } else {
            showToast('Desktop engine connection unavailable.');
          }
        }}
      />

      {!isSetupComplete ? (
        setupState === 'setup' ? (
          <Onboarding
            folders={directories.length}
            modelReady={Boolean(telemetry.isModelOnline)}
            installedModels={telemetry.installedModels || []}
            theme={theme}
            onThemeChange={setTheme}
            onComplete={() => {
              setSetupState('workspace');
              void reloadFolders();
              void refreshTelemetry();
            }}
          />
        ) : (
          <div className="gb-standalone-setup gb-ui" aria-busy="true" />
        )
      ) : (
        <>
          <div className="gb-shell-body" data-purpose="desktop-body">
            <NavigationSidebar collapsed={sidebarCollapsed} onToggle={()=>setSidebarCollapsed(value=>!value)} active={isSettingsOpen?'settings':destination} onNavigate={id=>{if(id==='settings'){setSettingsTab('general');setIsSettingsOpen(true)}else{setDestination(id)}}}/>
            <div className="gb-workspace">
              {destination!=='assistant'&&<header className="gb-workspace-toolbar"><h1>{({assistant:'Assistant',knowledge:'Knowledge & Documents',activity:'Activities',models:'AI Models',devices:'Paired Devices',privacy:'Privacy',settings:'Settings'})[destination]}</h1></header>}
              <div className="gb-route" hidden={destination!=='assistant'}><ErrorBoundary scope="assistant"><MainSearchArea indexedChunks={totalChunks} isModelOnline={Boolean(telemetry.isModelOnline)} modelChecked={telemetryChecked} contextToggle={<IconButton label={contextOpen?'Hide context panel':'Show context panel'} variant="ghost" aria-expanded={contextOpen} aria-controls="context-panel" onClick={()=>{if(contextOpen)closeContext();else{sourceTrigger.current=document.activeElement as HTMLElement;setContextOpen(true)}}}><PanelRight size={18}/></IconButton>} onAddFolder={()=>{void window.ghostbrain?.addFolder().then(()=>reloadFolders()).catch((err)=>setAppError(toUserSafeError(err,'files')))}} onOpenSettings={handleInstallModelFromSidebar} onCitationClick={openSource}/></ErrorBoundary></div>
              <div className="gb-route" hidden={destination!=='knowledge'}><ErrorBoundary scope="knowledge"><KnowledgeManagement directories={directories} onAddDirectory={async path => { await handleAddDirectory(path); }} onRemoveFolder={async (id, path) => { await handleRemoveFolder(id, path); }} onReindexFolder={async path => { await handleReindexFolder(path); }} onOpenFile={path => void openSource(path)} /></ErrorBoundary></div>
              <div className="gb-route" hidden={destination!=='activity'}><ErrorBoundary scope="activity"><RecentActivity active={destination==='activity'} onOpenFile={path => void openSource(path)} onOpenMessage={id=>{setDestination('assistant');requestAnimationFrame(()=>{const item=Array.from(document.querySelectorAll<HTMLElement>('[data-purpose]')).find(el=>el.dataset.purpose==='message-bubble-'+id);if(item){item.tabIndex=-1;item.focus();item.scrollIntoView({block:'center'})}else showToast('Open the Assistant to view your saved timeline.')})}}/></ErrorBoundary></div>
              <div className="gb-route" hidden={destination!=='models'}><ErrorBoundary scope="models"><AiModelsView active={destination==='models'} onChanged={()=>{void refreshTelemetry()}} onOpenAdvancedSettings={()=>{setSettingsTab('advanced');setIsSettingsOpen(true)}}/></ErrorBoundary></div>
              <div className="gb-route" hidden={destination!=='devices'}><ErrorBoundary scope="devices"><ConnectedDevices active={destination==='devices'} relayConnected={relayConnected}/></ErrorBoundary></div>
              <div className="gb-route" hidden={destination!=='privacy'}><ErrorBoundary scope="privacy"><div className="gb-destination gb-management"><PrivacyDashboard active={destination==='privacy'} titleAs="h1" onManageDevices={()=>setDestination('devices')} onOpenResetData={()=>{setSettingsTab('advanced');setIsSettingsOpen(true)}}/></div></ErrorBoundary></div>
            </div>
            {contextOpen&&destination==='assistant'&&!isSettingsOpen&&<ContextPanel source={sourcePreview} onClose={closeContext} onSelectFile={path=>void openSource(path)}/>}
          </div>

          {/* Bottom Status Bar */}
          <StatusBar
            engineAvailable={Boolean(window.ghostbrain)}
            relayConnected={relayConnected}
            phoneLinked={phoneLinked}
            totalChunks={totalChunks}
            vectorModel="all-MiniLM-L6-v2"
            latencyMs={lastResponseMs}
            hardwareTier={statusModelTier}
            hostRamUsedMB={telemetry.hostUsedRamMB}
            hostRamTotalMB={telemetry.hostTotalRamMB}
          />

          {/* Settings Modal (Full Screen Workstation Dialog) */}
          <SettingsModal
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            currentMode={networkMode}
            currentModel={telemetry.activeModel}
            telemetry={telemetry}
            initialTab={settingsTab}
            themePreference={themePreference}
            onThemeChange={setTheme}
            onNavigate={id=>{setIsSettingsOpen(false);setDestination(id)}}
            onSave={handleSaveSettings}
          />
        </>
      )}
    </div>
  );
}

export default App;


