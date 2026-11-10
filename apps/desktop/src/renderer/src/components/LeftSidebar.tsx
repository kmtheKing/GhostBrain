import React, { useState, useEffect } from 'react';
import { Folder, Activity, Link2, Plus, AlertCircle, CheckCircle2, RefreshCw, HardDrive, Trash2 } from 'lucide-react';
import type { WatchedDirectory, TelemetryState, PairedClient } from '../types';

interface LeftSidebarProps {
  onlyKnowledge?: boolean;
  directories: WatchedDirectory[];
  telemetry: TelemetryState;
  pairedClients: PairedClient[];
  onAddDirectoryClick: () => void;
  onDirectoryClick?: (directory: WatchedDirectory) => void;
  onRemoveFolder?: (id: string, path: string) => void;
  onReindexFolder?: (path: string) => void;
  onOpenSettings?: () => void;
  onInstallModel?: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  onlyKnowledge = false,
  directories,
  telemetry,
  pairedClients,
  onAddDirectoryClick,
  onDirectoryClick,
  onRemoveFolder,
  onReindexFolder,
  onOpenSettings,
  onInstallModel,
}) => {
  const [indexProgress, setIndexProgress] = useState<{
    current: string;
    total: number;
    indexed: number;
    skipped: number;
    folderPath?: string;
  } | null>(null);

  useEffect(() => {
    if (window.ghostbrain?.onRagIndexProgress) {
      const unsub = window.ghostbrain.onRagIndexProgress((prog: any) => {
        setIndexProgress(prog);
        if (prog && prog.total > 0 && (prog.indexed + prog.skipped) >= prog.total) {
          setTimeout(() => setIndexProgress(null), 3000);
        }
      });
      return () => unsub?.();
    }
  }, []);

  const totalVaultChunks = directories.reduce((acc, d) => acc + (d.chunks || 0), 0);
  const hostTotalGB = (telemetry.hostTotalRamMB ? telemetry.hostTotalRamMB / 1024 : 0);
  const hostUsedGB = (telemetry.hostUsedRamMB ? telemetry.hostUsedRamMB / 1024 : 0);
  const hostRamPercent = Math.min(100, Math.round(hostTotalGB > 0 ? (hostUsedGB / hostTotalGB) * 100 : 0));

  return (
    <aside
      className="w-full md:w-72 lg:w-80 flex flex-col bg-slate-50/90 dark:bg-zinc-950/70 min-w-0 overflow-x-hidden overflow-y-auto transition-colors duration-200 border-r border-slate-200 dark:border-zinc-800 shrink-0 select-none"
      data-purpose="left-sidebar"
    >
      {/* Section 1: Watched Directories */}
      <section className="p-3.5 border-b border-slate-200 dark:border-zinc-800" data-purpose="watched-directories-section">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center space-x-1.5 text-slate-800 dark:text-zinc-200 font-bold uppercase tracking-wider text-xs font-mono">
            <Folder className="w-3.5 h-3.5 text-amber-500" />
            <span>Watched Directories</span>
          </div>
          <div className="flex flex-col items-end text-[10px] font-mono">
            <span className="text-slate-500 dark:text-zinc-400">
              {directories.length} {directories.length === 1 ? 'Folder' : 'Folders'}
            </span>
            <span className="text-cyan-600 dark:text-cyan-400 font-semibold">
              {totalVaultChunks.toLocaleString()} chunks
            </span>
          </div>
        </div>

        {/* Live Indexing Progress Bar */}
        {indexProgress && (
          <div className="mb-3 p-2.5 rounded-lg border border-cyan-500/60 bg-cyan-950/40 text-xs font-mono space-y-1.5 shadow-xs animate-in fade-in">
            <div className="flex items-center justify-between text-[11px] font-bold text-cyan-300">
              <span className="flex items-center space-x-1.5">
                <RefreshCw className="w-3 h-3 text-cyan-400 animate-spin" />
                <span>INDEXING VAULT...</span>
              </span>
              <span>
                {indexProgress.indexed + indexProgress.skipped} / {indexProgress.total} files
              </span>
            </div>
            <div className="w-full bg-zinc-800 h-1.5 rounded overflow-hidden">
              <div
                className="bg-cyan-400 h-full rounded transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round(((indexProgress.indexed + indexProgress.skipped) / Math.max(1, indexProgress.total)) * 100))}%`
                }}
              ></div>
            </div>
            <div className="text-[10px] text-zinc-400 truncate" title={indexProgress.current}>
              Translating: <span className="text-zinc-200">{indexProgress.current.split(/[\\/]/).pop()}</span>
            </div>
          </div>
        )}

        {/* Directory Cards or Empty State */}
        <div className="space-y-2 mb-2.5">
          {directories.length === 0 ? (
            <div className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/40 text-center">
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 font-mono leading-relaxed">
                No directories indexed yet.
              </p>
              <p className="text-[10px] text-slate-400 dark:text-zinc-500 mt-1">
                Add local folders from your disk to enable hybrid search with citations.
              </p>
            </div>
          ) : (
            directories.map((dir) => {
              const basename = dir.path.split(/[\\/]/).pop() || dir.path;
              const isCurrentlyIndexing = Boolean(
                indexProgress &&
                (indexProgress.folderPath === dir.path ||
                  (indexProgress.current && indexProgress.current.toLowerCase().startsWith(dir.path.toLowerCase())))
              );
              return (
                <div
                  key={dir.id}
                  onClick={() => onDirectoryClick?.(dir)}
                  className="group p-2.5 rounded-lg border border-slate-200/90 dark:border-zinc-800 hover:border-cyan-500/60 bg-white dark:bg-zinc-900/60 shadow-xs hover:shadow-sm transition cursor-pointer relative"
                  data-purpose={`vault-card-${dir.id}`}
                  title={`Click to filter search to ${dir.path}`}
                >
                  <div className="flex items-center justify-between font-mono font-semibold text-xs text-slate-800 dark:text-zinc-200">
                    <span className="truncate pr-2 font-bold text-slate-900 dark:text-zinc-100">{basename}</span>
                    <div className="flex items-center space-x-1 shrink-0">
                      {isCurrentlyIndexing ? (
                        <span className="flex items-center space-x-1 text-[10px] text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800/50 px-1.5 py-0.5 rounded font-medium">
                          <RefreshCw className="w-2.5 h-2.5 text-cyan-500 animate-spin" />
                          <span>Indexing</span>
                        </span>
                      ) : dir.status === 'Live' ? (
                        <span className="flex items-center space-x-1 text-[10px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 px-1.5 py-0.5 rounded font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                          <span>Live</span>
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-600 dark:text-zinc-400 font-mono bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 px-1.5 py-0.5 rounded font-medium">
                          {dir.status}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-400 dark:text-zinc-500 truncate mt-0.5 font-mono" title={dir.path}>
                    {dir.path}
                  </div>

                  <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-zinc-800/60 text-[11px] text-slate-500 dark:text-zinc-400 font-mono flex items-center justify-between">
                    <span className="text-cyan-700 dark:text-cyan-400 font-semibold">{dir.chunks.toLocaleString()} chunks indexed</span>
                    <div className="flex items-center space-x-1 opacity-80 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReindexFolder?.(dir.path);
                        }}
                        className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer ${
                          isCurrentlyIndexing ? 'text-cyan-500 animate-spin' : 'text-slate-400 hover:text-cyan-500'
                        }`}
                        title={isCurrentlyIndexing ? 'Indexing in progress...' : 'Re-index this folder'}
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveFolder?.(dir.id, dir.path);
                        }}
                        className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-400 hover:text-red-500 transition cursor-pointer"
                        title="Remove folder from index"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Add Directory Action Button */}
        <button
          type="button"
          onClick={onAddDirectoryClick}
          className="w-full py-1.5 px-3 rounded-lg border border-dashed border-slate-300 dark:border-zinc-700 hover:border-cyan-500 hover:bg-white dark:hover:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:text-cyan-600 dark:hover:text-cyan-300 transition text-xs flex items-center justify-center space-x-1.5 font-mono bg-slate-100/50 dark:bg-transparent cursor-pointer"
          data-purpose="add-directory-button"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>[+ Add Directory]</span>
        </button>
      </section>

      {!onlyKnowledge && <>
      {/* Section 2: Real System Telemetry */}
      <section className="p-3.5 border-b border-slate-200 dark:border-zinc-800 flex-1" data-purpose="system-telemetry-section">
        <div className="flex items-center space-x-1.5 text-slate-800 dark:text-zinc-200 font-bold uppercase tracking-wider text-xs mb-3 font-mono">
          <Activity className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
          <span>System Telemetry</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
          {/* CPU Gauge */}
          <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800/90 shadow-xs">
            <div className="text-slate-500 dark:text-zinc-400 text-[10px] font-semibold">CPU LOAD</div>
            <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-baseline justify-between mt-0.5">
              <span>{telemetry.cpuCores > 0 ? `${telemetry.cpuLoad}%` : '—'}</span>
              <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-normal">{telemetry.cpuCores} Cores</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded mt-1.5 overflow-hidden">
              <div
                className="bg-emerald-500 dark:bg-emerald-400 h-full rounded transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, telemetry.cpuLoad))}%` }}
              ></div>
            </div>
            <div className="text-[9px] text-slate-400 dark:text-zinc-500 truncate mt-1" title={telemetry.cpuModel}>
              {telemetry.cpuModel?.split(' ')[0] || 'Host CPU'}
            </div>
          </div>

          {/* Real Host RAM Gauge */}
          <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800/90 shadow-xs">
            <div className="text-slate-500 dark:text-zinc-400 text-[10px] font-semibold">HOST RAM</div>
            <div className="text-sm font-bold text-slate-800 dark:text-zinc-200 flex items-baseline justify-between mt-0.5">
              <span>{hostTotalGB > 0 ? `${hostUsedGB.toFixed(1)}GB` : '—'}</span>
              <span className="text-[9px] text-slate-400 dark:text-zinc-500 font-normal">/ {hostTotalGB > 0 ? `${hostTotalGB.toFixed(0)}GB` : '—'}</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-zinc-800 h-1.5 rounded mt-1.5 overflow-hidden">
              <div
                className="bg-cyan-500 dark:bg-cyan-400 h-full rounded transition-all duration-500"
                style={{ width: `${hostRamPercent}%` }}
              ></div>
            </div>
            <div className="text-[9px] text-slate-400 dark:text-zinc-500 mt-1 flex justify-between">
              <span>App RSS:</span>
              <strong className="text-slate-600 dark:text-zinc-300">{telemetry.hostRamMB > 0 ? `${telemetry.hostRamMB}MB` : '—'}</strong>
            </div>
          </div>

          {/* HARDWARE PROFILE BADGE (Honest Status: Active only when model weights are online) */}
          <div
            onClick={onOpenSettings}
            className="col-span-2 p-2.5 rounded-lg bg-white dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-800/90 shadow-xs hover:border-cyan-500/50 cursor-pointer transition-all"
          >
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wide">
              <span className="text-slate-500 dark:text-zinc-400 font-mono">HARDWARE PROFILE</span>
              {telemetry.isModelOnline ? (
                <span className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 font-semibold bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>{telemetry.installedModels?.[0]?.includes('GPU') ? 'GPU_HIGH' : telemetry.installedModels?.[0]?.includes('CPU') ? 'CPU_LITE' : 'ACTIVE TIER'}</span>
                </span>
              ) : (
                <span className="flex items-center space-x-1 text-slate-500 dark:text-zinc-400 font-medium bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-zinc-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                  <span>NO LOCAL LLM</span>
                </span>
              )}
            </div>

            <div className="mt-1.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 font-mono truncate max-w-[190px]" title={telemetry.isModelOnline && telemetry.installedModels?.[0] ? telemetry.installedModels[0] : 'No local model loaded'}>
                  {telemetry.isModelOnline && telemetry.installedModels?.[0] ? telemetry.installedModels[0] : 'No local model loaded'}
                </span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded border font-mono ${
                  telemetry.isModelOnline
                    ? 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-700'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/50'
                }`}>
                  {telemetry.isModelOnline ? 'Worker' : 'Offline'}
                </span>
              </div>
              <div className="text-[10px] text-slate-500 dark:text-zinc-400 flex items-center space-x-1.5">
                {telemetry.isModelOnline ? (
                  <>
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    <span>LLM inference active on device</span>
                  </>
                ) : (
                  <span className="text-slate-400">Click to install in Settings</span>
                )}
              </div>
              {!telemetry.isModelOnline && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onInstallModel) {
                      onInstallModel();
                    } else if (onOpenSettings) {
                      onOpenSettings();
                    }
                  }}
                  className="w-full mt-2 py-1.5 px-2 rounded-md bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 text-white font-bold text-[10px] shadow-xs flex items-center justify-center space-x-1.5 transition cursor-pointer"
                >
                  <HardDrive className="w-3 h-3" />
                  <span>⚡ 1-Click Install Model</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Paired Web Clients */}
      <section className="p-3.5 bg-slate-50/70 dark:bg-zinc-950 transition-colors duration-200" data-purpose="paired-clients-section">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-1.5 text-slate-800 dark:text-zinc-200 font-bold uppercase tracking-wider text-xs font-mono">
            <Link2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span>Paired Web Clients</span>
          </div>
          <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono">P2P Relay</span>
        </div>

        <div className="space-y-1.5">
          {pairedClients.length === 0 ? (
            <div className="p-2.5 rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/40 text-[11px] text-slate-400 dark:text-zinc-500">
              <span>No mobile clients paired.</span>
            </div>
          ) : (
            pairedClients.map((client) => (
              <div
                key={client.id}
                className="p-2 rounded-lg bg-white dark:bg-zinc-900/60 border border-slate-200 dark:border-zinc-800 flex items-center justify-between shadow-xs font-mono"
                data-purpose="client-item"
              >
                <div className="flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span className="text-xs text-slate-700 dark:text-zinc-300 font-medium">{client.name}</span>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500">{client.ip}</span>
              </div>
            ))
          )}
        </div>
      </section>
      </>}
    </aside>
  );
};
