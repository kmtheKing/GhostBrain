import { useState, useEffect, useCallback } from 'react';
import type { NetworkMode, WatchedDirectory, TelemetryState, PairedClient } from './types';
import { TitleBar } from './components/TitleBar';
import { LeftSidebar } from './components/LeftSidebar';
import { MainSearchArea } from './components/MainSearchArea';
import { StatusBar } from './components/StatusBar';
import { SettingsModal } from './components/SettingsModal';
import { AddDirectoryModal } from './components/AddDirectoryModal';

export function App() {
  const [lastResponseMs, setLastResponseMs] = useState(0);
  const [relayConnected, setRelayConnected] = useState(false);
  const [sourcePreview, setSourcePreview] = useState<{ path: string; content?: string; error?: string } | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [networkMode, setNetworkMode] = useState<NetworkMode>('cloud-relay');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAddDirOpen, setIsAddDirOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const refreshRelay = async () => {
      try { setRelayConnected(Boolean((await window.ghostbrain?.getRelayStatus())?.connected)); }
      catch (error) { setRelayConnected(false); console.error('Relay status:', error); }
    };
    void refreshRelay();
    const timer = setInterval(refreshRelay, 3000);
    const unsubscribe = window.ghostbrain?.onChatDone(done => setLastResponseMs(done.latencyMs));
    return () => { clearInterval(timer); unsubscribe?.(); };
  }, []);

  const openSource = async (target: string) => {
    setSourcePreview({ path: target });
    try {
      if (!window.ghostbrain?.readRagFile) throw new Error('Desktop file bridge unavailable');
      const file = await window.ghostbrain.readRagFile(target);
      setSourcePreview({ path: file.path, content: file.content });
    } catch (error) { setSourcePreview({ path: target, error: error instanceof Error ? error.message : String(error) }); }
  };

  // Sync dark class on documentElement and body for Tailwind class-based dark mode
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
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
          activeModel: combinedModels.length > 0
            ? (prev.activeModel.includes('None') || prev.activeModel.includes('Search Only') ? combinedModels[0] : prev.activeModel)
            : 'None (Search Only)'
        }));
      } catch (err) {
        console.error('Failed to query system telemetry:', err);
      }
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
          showToast('Paired client connected');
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

  const handleAddDirectory = async (newDir: Omit<WatchedDirectory, 'id'>) => {
    if (!window.ghostbrain?.addFolder) throw new Error('Desktop engine connection unavailable. Restart GhostBrain.');
    if (window.ghostbrain?.addFolder) {
      try {
        const added = await window.ghostbrain.addFolder(newDir.path);
        if (added) {
          await reloadFolders();
          showToast(`Started watching ${added.absPath}`);
          return;
        }
      } catch (err) {
        console.error('Failed to add folder via IPC:', err);
        throw err;
      }
    }
    throw new Error('The directory was not registered by the engine.');
  };

  const handleRemoveFolder = async (id: string, folderPath: string) => {
    const numericId = parseInt(id.replace(/^folder-|^dir-/, ''), 10);
    if (!isNaN(numericId) && window.ghostbrain?.removeFolder) {
      try {
        await window.ghostbrain.removeFolder(numericId);
        await reloadFolders();
        showToast(`Removed folder: ${folderPath.split(/[\\/]/).pop()}`);
        return;
      } catch (err) {
        console.error('Failed to remove folder via IPC:', err);
      }
    }
    await reloadFolders();
  };

  const handleReindexFolder = async (folderPath: string) => {
    showToast(`Re-indexing ${folderPath.split(/[\\/]/).pop()}...`);
    if (window.ghostbrain?.reindexFolder) {
      try {
        await window.ghostbrain.reindexFolder(folderPath);
        await reloadFolders();
        showToast(`Finished re-indexing ${folderPath.split(/[\\/]/).pop()}`);
      } catch (err) {
        console.error('Failed to reindex folder:', err);
      }
    } else if (window.ghostbrain?.indexRagFolder) {
      try {
        await window.ghostbrain.indexRagFolder(folderPath);
        await reloadFolders();
        showToast(`Finished re-indexing ${folderPath.split(/[\\/]/).pop()}`);
      } catch (err) {
        console.error('Failed to index folder:', err);
      }
    }
  };

  const [settingsTab, setSettingsTab] = useState<'network' | 'llm' | 'search' | 'security' | 'indexing'>('llm');

  const handleInstallModelFromSidebar = () => {
    setSettingsTab('llm');
    setIsSettingsOpen(true);
    window.dispatchEvent(new CustomEvent('ghostbrain:open-settings', { detail: { tab: 'llm' } }));
  };

  const handleSaveSettings = (newMode: NetworkMode, newModel: string) => {
    setNetworkMode(newMode);
    refreshTelemetry();
    showToast(
      `Updated settings: ${newMode === 'cloud-relay' ? 'Cloud Relay Mode' : 'AirGap LAN Host Mode'}`
    );
  };

  const totalChunks = directories.reduce((acc, curr) => acc + curr.chunks, 0);

  return (
    <div
      id="app-root"
      className={`${
        theme === 'dark' ? 'dark' : ''
      } h-screen w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-zinc-950 font-mono text-xs select-none transition-colors duration-200`}
    >
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-12 right-6 z-50 bg-slate-900/95 dark:bg-zinc-800 text-white dark:text-zinc-100 text-xs px-4 py-2 rounded-xl shadow-xl border border-slate-700/80 backdrop-blur-md animate-in fade-in slide-in-from-top-2 flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
          <span>{toastMessage}</span>
        </div>
      )}

      {!window.ghostbrain && <div role="alert" className="px-4 py-2 bg-red-950 text-red-200">Desktop engine connection unavailable. Restart GhostBrain to restore file access, search and settings.</div>}
      {/* Top TitleBar spanning full width */}
      <TitleBar
        theme={theme}
        setTheme={setTheme}
        networkMode={networkMode}
        relayConnected={relayConnected}
        isMaximized={isMaximized}
        onOpenSettings={() => {
          setSettingsTab('network');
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

      {/* Main Desktop Workstation Body (Edge-to-Edge) */}
      <div
        className="flex-1 flex flex-col md:flex-row overflow-hidden divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-zinc-800 transition-colors duration-200"
        data-purpose="desktop-body"
      >
        {/* Left Sidebar */}
        <LeftSidebar
          directories={directories}
          telemetry={telemetry}
          pairedClients={pairedClients}
          onAddDirectoryClick={() => setIsAddDirOpen(true)}
          onDirectoryClick={(dir) => showToast(`Active scope: ${dir.path}`)}
          onRemoveFolder={handleRemoveFolder}
          onReindexFolder={handleReindexFolder}
          onOpenSettings={() => {
            setSettingsTab('llm');
            setIsSettingsOpen(true);
          }}
          onInstallModel={handleInstallModelFromSidebar}
        />

        {/* Main Content Area */}
        <MainSearchArea
          onOpenSettings={handleInstallModelFromSidebar}
          onCitationClick={openSource}
        />
      </div>

      {/* Bottom Status Bar */}
      <StatusBar
        totalChunks={totalChunks}
        vectorModel="all-MiniLM-L6-v2"
        latencyMs={lastResponseMs}
        hardwareTier={
          telemetry.isModelOnline
            ? (telemetry.installedModels?.[0]?.includes('Qwen') ? 'Local model loaded' : telemetry.installedModels?.[0]?.includes('Llama') ? 'Local model loaded' : (telemetry.activeModel || 'Local model loaded'))
            : 'SEARCH ONLY (No LLM)'
        }
        hostRamUsedMB={telemetry.hostUsedRamMB}
        hostRamTotalMB={telemetry.hostTotalRamMB}
      />

      {sourcePreview && <div className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-5">
        <section role="dialog" aria-modal="true" aria-label="Source document" className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 rounded-xl border border-zinc-600 w-full max-w-3xl max-h-[85vh] flex flex-col p-4 gap-3">
          <header className="flex items-center gap-3 justify-between"><span className="break-all font-mono text-xs">{sourcePreview.path}</span><button type="button" onClick={() => setSourcePreview(null)} className="border rounded px-3 py-1">Close source</button></header>
          {sourcePreview.error ? <p role="alert" className="text-red-500 break-words">{sourcePreview.error}</p> : <pre className="overflow-auto whitespace-pre-wrap break-words text-xs select-text">{sourcePreview.content ?? 'Reading source file...'}</pre>}
        </section>
      </div>}

      {/* Settings Modal (Full Screen Workstation Dialog) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        currentMode={networkMode}
        currentModel={telemetry.activeModel}
        telemetry={telemetry}
        initialTab={settingsTab}
        onSave={handleSaveSettings}
      />

      {/* Add Directory Modal */}
      <AddDirectoryModal
        isOpen={isAddDirOpen}
        onClose={() => setIsAddDirOpen(false)}
        onAdd={handleAddDirectory}
      />
    </div>
  );
}

export default App;
