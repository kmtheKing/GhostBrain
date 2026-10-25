import React from 'react';

interface StatusBarProps {
  totalChunks?: number;
  vectorModel?: string;
  latencyMs?: number;
  hardwareTier?: string;
  hostRamUsedMB?: number;
  hostRamTotalMB?: number;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  totalChunks = 0,
  latencyMs = 0,
  hardwareTier = 'SEARCH ONLY (No LLM)',
  hostRamUsedMB = 0,
  hostRamTotalMB = 0,
}) => {
  const ramUsedGB = (hostRamUsedMB / 1024).toFixed(1);
  const ramTotalGB = (hostRamTotalMB / 1024).toFixed(0);

  const isLlmActive = !hardwareTier.includes('NO LLM') && !hardwareTier.includes('SEARCH ONLY');

  return (
    <footer
      className="w-full h-6 bg-white dark:bg-zinc-900/90 border-t border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3 overflow-x-auto whitespace-nowrap px-3 text-[10px] font-mono text-slate-500 dark:text-zinc-400 shrink-0 transition-colors duration-200 select-none"
      data-purpose="electron-statusbar"
    >
      <div className="flex items-center space-x-3">
        <span className="flex items-center space-x-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${totalChunks > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
          <span className="font-medium text-slate-700 dark:text-zinc-300">
            Vault Index: {totalChunks.toLocaleString()} Chunks
          </span>
        </span>
        <span className="text-slate-300 dark:text-zinc-700">|</span>
        <span>Local BLOB vectors + FTS5</span>
        <span className="text-slate-300 dark:text-zinc-700">|</span>
        <span className={`px-1.5 py-0.5 rounded border font-bold ${
          isLlmActive
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50'
            : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700'
        }`}>
          [{hardwareTier}]
        </span>
        <span className="text-slate-400 dark:text-zinc-500">RAM: {ramUsedGB}GB / {ramTotalGB}GB</span>
      </div>

      <div className="flex items-center space-x-2">
        <span className="text-slate-400 dark:text-zinc-500">Last response:</span>
        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
          {latencyMs > 0 ? `${latencyMs}ms` : 'Not measured'}
        </span>
        <span className="text-slate-300 dark:text-zinc-700">|</span>
        <span>Local SQLite</span>
      </div>
    </footer>
  );
};
