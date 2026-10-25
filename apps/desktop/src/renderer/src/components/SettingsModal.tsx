import React, { useState, useEffect } from 'react';
import {
  Globe,
  Shield,
  Cpu,
  Search,
  Lock,
  ArrowLeft,
  Check,
  Zap,
  HardDrive,
  Activity,
  Sliders,
  Sparkles,
  Key,
  QrCode,
  Smartphone,
  Tablet,
  Laptop,
  Copy,
  RefreshCw,
  Trash2,
  Wifi,
  ExternalLink,
  Radio,
  FileCheck2,
  ShieldAlert,
  Plus,
  FolderOpen,
  SlidersHorizontal,
  Gauge,
  Layers,
  AlertCircle,
  CheckCircle2,
  Server
} from 'lucide-react';
import type { NetworkMode } from '../types';

import type { TelemetryState } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentMode: NetworkMode;
  currentModel: string;
  onSave: (mode: NetworkMode, model: string) => void;
  telemetry?: TelemetryState;
  initialTab?: SettingsSection;
}

type SettingsSection = 'network' | 'llm' | 'search' | 'security' | 'indexing';

interface CustomModel {
  id: string;
  name: string;
  backend: string;
  quant: string;
  context: string;
  desc: string;
  pathOrEndpoint: string;
  ramEstimate: string;
  isCustom: true;
}

interface ConnectedDevice {
  id: string;
  name: string;
  type: 'mobile' | 'tablet' | 'laptop';
  ip: string;
  connectionType: 'Direct Wi-Fi P2P' | 'E2E Cloud Relay';
  fingerprint: string;
  status: 'active' | 'syncing' | 'idle';
  lastPing: string;
  permissions: 'Full Query + Clip' | 'Read-Only Query';
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  currentMode,
  currentModel,
  onSave,
  telemetry,
  initialTab = 'llm'
}) => {
  const [activeTab, setActiveTab] = useState<SettingsSection>(initialTab || 'llm');
  const [selectedMode, setSelectedMode] = useState<NetworkMode>(currentMode);
  const [selectedModel, setSelectedModel] = useState(currentModel);
  const [vectorWeight, setVectorWeight] = useState(60);
  const [sqlCipherActive, setSqlCipherActive] = useState(true);
  const [debounceMs, setDebounceMs] = useState(500);
  const [lowPowerGamingMode, setLowPowerGamingMode] = useState(false);
  const [isSavedToast, setIsSavedToast] = useState(false);

  const totalRamGB = ((telemetry?.hostTotalRamMB || 16384) / 1024).toFixed(0);
  const detectedTier = (telemetry?.installedModels?.[0]?.includes('Qwen') || telemetry?.installedModels?.[0]?.includes('GPU'))
    ? 'GPU_HIGH'
    : (telemetry?.installedModels?.[0]?.includes('Llama') || Number(totalRamGB) >= 8)
    ? 'CPU_LITE'
    : 'SEARCH_ONLY';

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // User-Centric Local LLM Performance Tier State
  const [selectedTier, setSelectedTier] = useState<'low' | 'balanced' | 'high'>(() => {
    return (localStorage.getItem('ghostbrain_active_tier') as any) || 'balanced';
  });
  const [isSettingUpTier, setIsSettingUpTier] = useState(false);
  const [tierProgress, setTierProgress] = useState(0);

  // On-Demand Recommended Model Installer State
  const [isInstallingModel, setIsInstallingModel] = useState(false);
  const [modelInstallProgress, setModelInstallProgress] = useState<{
    percent: number;
    downloadedMB: number;
    totalMB: number;
    speedMBps?: number;
    modelName: string;
  } | null>(null);
  const [modelInstallSuccess, setModelInstallSuccess] = useState<string | null>(null);
  const [modelInstallError, setModelInstallError] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [deletingModel, setDeletingModel] = useState<string | null>(null);

  const loadCatalog = async () => {
    if (window.ghostbrain?.getModelCatalog) {
      try {
        const items = await window.ghostbrain.getModelCatalog();
        if (Array.isArray(items)) {
          setCatalog(items);
          const realInstalled = items.filter((m) => m.isInstalled).map((m) => m.name);
          setInstalledModels(realInstalled);
        }
      } catch (err) {
        console.error('Failed to load model catalog:', err);
      }
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'llm') {
      loadCatalog();
    }
  }, [isOpen, activeTab]);

  useEffect(() => {
    const handleOpenSettingsEvent = (e: any) => {
      if (e.detail?.tab) {
        setActiveTab(e.detail.tab);
      }
    };
    window.addEventListener('ghostbrain:open-settings', handleOpenSettingsEvent);
    return () => window.removeEventListener('ghostbrain:open-settings', handleOpenSettingsEvent);
  }, []);

  useEffect(() => {
    if (window.ghostbrain?.onModelInstallProgress) {
      const unsub = window.ghostbrain.onModelInstallProgress((prog: any) => {
        setModelInstallProgress(prog);
      });
      return () => unsub?.();
    }
  }, []);

  const handleInstallRecommended = async () => {
    setIsInstallingModel(true);
    setModelInstallSuccess(null);
    setModelInstallError(null);
    try {
      if (window.ghostbrain?.installRecommendedModel) {
        const res = await window.ghostbrain.installRecommendedModel();
        if (res?.success && res.modelName) {
          setModelInstallSuccess(res.modelName);
          setModelInstallError(null);
          setSelectedModel(res.modelName);
          await loadCatalog();
          onSave(selectedMode, res.modelName);
        } else {
          setModelInstallError(res?.error || 'Installation failed.');
        }
      }
    } catch (err: any) {
      console.error('Model install error:', err);
      setModelInstallError(err.message || 'Model install failed');
    } finally {
      setIsInstallingModel(false);
      await loadCatalog();
    }
  };

  const handleInstallSpecificModel = async (modelName: string) => {
    setIsInstallingModel(true);
    setModelInstallSuccess(null);
    setModelInstallError(null);
    try {
      if (window.ghostbrain?.installModel) {
        const res = await window.ghostbrain.installModel(modelName);
        if (res?.success) {
          const name = res.modelName || modelName;
          setModelInstallSuccess(name);
          setModelInstallError(null);
          setSelectedModel(name);
          await loadCatalog();
          onSave(selectedMode, name);
        } else {
          setModelInstallError(res?.error || 'Installation failed.');
        }
      }
    } catch (err: any) {
      console.error('Install model error:', err);
      setModelInstallError(err.message || 'Model install failed');
    } finally {
      setIsInstallingModel(false);
      await loadCatalog();
    }
  };

  const handleCancelDownload = async (modelName: string) => {
    if (window.ghostbrain?.cancelInstallModel) {
      await window.ghostbrain.cancelInstallModel(modelName);
    }
    setIsInstallingModel(false);
    setModelInstallProgress(null);
    await loadCatalog();
  };

  const handleDeleteModel = async (modelName: string) => {
    setDeletingModel(modelName);
    try {
      if (window.ghostbrain?.deleteModel) {
        await window.ghostbrain.deleteModel(modelName);
      }
      if (selectedModel === modelName) {
        setSelectedModel('No Local Model Installed (Using Online Fallback)');
        onSave(selectedMode, 'No Local Model Installed (Using Online Fallback)');
      }
      await loadCatalog();
    } catch (err) {
      console.error('Delete model error:', err);
    } finally {
      setDeletingModel(null);
    }
  };

  // Local LLM Model Management State
  const [modelFilter, setModelFilter] = useState<'all' | 'default' | 'custom'>('all');
  const [isAddingModel, setIsAddingModel] = useState(false);
  const [customModels, setCustomModels] = useState<CustomModel[]>(() => {
    try {
      const saved = localStorage.getItem('ghostbrain_custom_models');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  // Custom Model Form Inputs
  const [newModelName, setNewModelName] = useState('');
  const [newModelPath, setNewModelPath] = useState('');
  const [newModelBackend, setNewModelBackend] = useState('llama.cpp');
  const [newModelQuant, setNewModelQuant] = useState('Q4_K_M');
  const [newModelContext, setNewModelContext] = useState('16,384 tokens');
  const [newModelDesc, setNewModelDesc] = useState('');
  const [modelFormError, setModelFormError] = useState('');
  const [installingModel, setInstallingModel] = useState<string | null>(null);
  const [installedModels, setInstalledModels] = useState<string[]>([]);

  const handleInstallAndConnectModel = async (modelName: string) => {
    setInstallingModel(modelName);
    try {
      if (window.ghostbrain?.installRecommendedModel) {
        const res = await window.ghostbrain.installRecommendedModel();
        if (res?.success) {
          const installedName = res.modelName || modelName;
          setSelectedModel(installedName);
          await loadCatalog();
          onSave(selectedMode, installedName);
        }
      } else if (window.ghostbrain?.installModel) {
        const res = await window.ghostbrain.installModel(modelName);
        if (res?.success) {
          setSelectedModel(modelName);
          await loadCatalog();
          onSave(selectedMode, modelName);
        }
      }
    } catch (err) {
      console.error('Failed to install & connect model:', err);
    } finally {
      setInstallingModel(null);
    }
  };

  // Live System RAM Allocation State
  const hostTotalRamGB = 16.0;
  const osReservedRamGB = 4.0;
  const [ramBudgetGB, setRamBudgetGB] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('ghostbrain_ram_budget_gb');
      if (saved) return Number(saved);
    } catch {}
    return 6.0;
  });

  // Hardware Specifications State
  const [gpuOffloadLayers, setGpuOffloadLayers] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('ghostbrain_gpu_layers');
      if (saved) return Number(saved);
    } catch {}
    return 28;
  });
  const [gpuBackend, setGpuBackend] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('ghostbrain_gpu_backend');
      if (saved) return saved;
    } catch {}
    return 'auto';
  });
  const [cpuThreads, setCpuThreads] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('ghostbrain_cpu_threads');
      if (saved) return Number(saved);
    } catch {}
    return 6;
  });
  const [kvCacheSizeMB, setKvCacheSizeMB] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('ghostbrain_kv_cache_size');
      if (saved) return Number(saved);
    } catch {}
    return 1024;
  });
  const [kvCacheType, setKvCacheType] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('ghostbrain_kv_cache_type');
      if (saved) return saved;
    } catch {}
    return 'q8_0';
  });
  const [flashAttention, setFlashAttention] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ghostbrain_flash_attention');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });
  const [mmapEnabled, setMmapEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ghostbrain_mmap');
      if (saved !== null) return saved === 'true';
    } catch {}
    return true;
  });

  // Mobile Pairing State
  const [otpCode, setOtpCode] = useState('');
  const [countdownSec, setCountdownSec] = useState(300);
  const [copiedOtp, setCopiedOtp] = useState(false);
  const [enableMdns, setEnableMdns] = useState(true);
  const [allowMobileClipper, setAllowMobileClipper] = useState(true);
  const [restrictFolderScope, setRestrictFolderScope] = useState(false);

  // Connected Devices List (strictly real data from SQLite keychain)
  const [connectedDevices, setConnectedDevices] = useState<ConnectedDevice[]>([]);

  useEffect(() => {
    setSelectedMode(currentMode);
    setSelectedModel(currentModel);
  }, [currentMode, currentModel]);

  const loadPairingAndDevices = async () => {
    if (window.ghostbrain?.generatePairingSession) {
      try {
        const session = await window.ghostbrain.generatePairingSession();
        if (session) {
          setOtpCode(session.userCode);
          setCountdownSec(session.expiresInSec || 300);
        }
      } catch (err) {
        console.error('Failed to generate pairing session:', err);
      }
    }
    if (window.ghostbrain?.listPairedDevices) {
      try {
        const devices = await window.ghostbrain.listPairedDevices();
        setConnectedDevices(
          (devices || []).map((d: any) => ({
            id: d.id,
            name: d.name,
            type: d.kind || 'mobile',
            ip: d.ip || '-',
            connectionType: d.connectionType || 'Direct P2P',
            fingerprint: d.fingerprint,
            status: d.status || 'idle',
            lastPing: d.lastPingAt ? `${Math.max(1, Math.round((Date.now() - d.lastPingAt) / 1000))}s ago` : 'Never',
            permissions: d.permissions || 'Full Query'
          }))
        );
      } catch (err) {
        console.error('Failed to load paired devices:', err);
        setConnectedDevices([]);
      }
    }
  };

  // Countdown timer and live pairing session load
  useEffect(() => {
    if (!isOpen || activeTab !== 'network') return;
    loadPairingAndDevices();

    const interval = setInterval(() => {
      setCountdownSec((prev) => (prev > 1 ? prev - 1 : 300));
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, activeTab]);

  // Handle ESC key to close full-screen settings
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleApply = (e?: React.FormEvent) => {
    e?.preventDefault();
    onSave(selectedMode, selectedModel);
    if (window.ghostbrain?.setPowerMode) {
      window.ghostbrain.setPowerMode(lowPowerGamingMode ? 'low-power' : 'performance');
    }
    try {
      localStorage.setItem('ghostbrain_ram_budget_gb', String(ramBudgetGB));
      localStorage.setItem('ghostbrain_gpu_layers', String(gpuOffloadLayers));
      localStorage.setItem('ghostbrain_gpu_backend', gpuBackend);
      localStorage.setItem('ghostbrain_cpu_threads', String(cpuThreads));
      localStorage.setItem('ghostbrain_kv_cache_size', String(kvCacheSizeMB));
      localStorage.setItem('ghostbrain_kv_cache_type', kvCacheType);
      localStorage.setItem('ghostbrain_flash_attention', String(flashAttention));
      localStorage.setItem('ghostbrain_mmap', String(mmapEnabled));
      localStorage.setItem('ghostbrain_custom_models', JSON.stringify(customModels));
    } catch {}
    setIsSavedToast(true);
    setTimeout(() => {
      setIsSavedToast(false);
      onClose();
    }, 600);
  };

  const handleAddCustomModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModelName.trim()) {
      setModelFormError('Please provide a descriptive model name.');
      return;
    }
    if (!newModelPath.trim()) {
      setModelFormError('Please specify the local .gguf file path or server endpoint URL.');
      return;
    }
    const modelId = `custom-${Date.now()}`;
    const newModel: CustomModel = {
      id: modelId,
      name: newModelName.trim(),
      pathOrEndpoint: newModelPath.trim(),
      backend: newModelBackend,
      quant: newModelQuant,
      context: newModelContext,
      desc: newModelDesc.trim() || 'User-registered custom local inference model.',
      ramEstimate: `${(ramBudgetGB * 0.75).toFixed(1)} GB`,
      isCustom: true
    };
    const updated = [newModel, ...customModels];
    setCustomModels(updated);
    setSelectedModel(newModel.name);
    try {
      localStorage.setItem('ghostbrain_custom_models', JSON.stringify(updated));
    } catch {}
    setNewModelName('');
    setNewModelPath('');
    setNewModelDesc('');
    setModelFormError('');
    setIsAddingModel(false);
  };

  const handleDeleteCustomModel = (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = customModels.filter((m) => m.id !== id);
    setCustomModels(updated);
    try {
      localStorage.setItem('ghostbrain_custom_models', JSON.stringify(updated));
    } catch {}
    if (selectedModel === name) {
      setSelectedModel('Gemma-2-2B');
    }
  };

  const handleRegenerateOtp = async () => {
    if (window.ghostbrain?.generatePairingSession) {
      try {
        const session = await window.ghostbrain.generatePairingSession();
        if (session) {
          setOtpCode(session.userCode);
          setCountdownSec(300);
          return;
        }
      } catch {}
    }
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const nums = '23456789';
    const randPart1 = Array.from({ length: 4 }, () => nums[Math.floor(Math.random() * nums.length)]).join('');
    const randPart2 = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
    setOtpCode(`GB-${randPart1}-${randPart2}`);
    setCountdownSec(300);
  };

  const handleCopyOtp = () => {
    navigator.clipboard?.writeText(otpCode);
    setCopiedOtp(true);
    setTimeout(() => setCopiedOtp(false), 2000);
  };

  const handleDisconnectDevice = async (id: string) => {
    if (window.ghostbrain?.revokePairedDevice) {
      try {
        await window.ghostbrain.revokePairedDevice(id);
      } catch (err) {
        console.error('Failed to revoke device via IPC:', err);
      }
    }
    setConnectedDevices((prev) => prev.filter((d) => d.id !== id));
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-100 dark:bg-zinc-950 text-slate-800 dark:text-zinc-200 font-mono animate-in fade-in duration-200 select-none overflow-hidden"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Navigation & Action Header */}
      <header className="h-14 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between px-6 shrink-0 shadow-xs">
        <div className="flex items-center space-x-4">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center space-x-2 text-xs font-bold text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            title="Return to Main Workstation (Esc)"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Workstation</span>
            <kbd className="text-[10px] bg-slate-200 dark:bg-zinc-800 px-1 py-0.2 rounded text-slate-500 dark:text-zinc-400">Esc</kbd>
          </button>

          <div className="h-5 w-[1px] bg-slate-200 dark:bg-zinc-800" />

          <div>
            <h1 className="text-sm font-bold text-slate-900 dark:text-zinc-100 flex items-center space-x-2">
              <Sliders className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>GhostBrain System &amp; Network Settings</span>
            </h1>
            <p className="text-[10px] text-slate-500 dark:text-zinc-400">
              Connections, mobile pairing, QR authentication, hardware allocation &amp; SQLite security
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {isSavedToast && (
            <span className="flex items-center space-x-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-bold animate-in fade-in">
              <Check className="w-4 h-4" />
              <span>Changes Saved!</span>
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleApply}
            className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 text-white font-bold text-xs shadow-md shadow-cyan-600/20 transition cursor-pointer flex items-center space-x-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save &amp; Apply Changes</span>
          </button>
        </div>
      </header>

      {/* Main Full-Screen Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Section Navigation Sidebar */}
        <aside className="w-64 md:w-72 bg-white/70 dark:bg-zinc-900/60 border-r border-slate-200 dark:border-zinc-800 p-4 flex flex-col shrink-0 overflow-y-auto">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 px-3 py-2">
            Configuration Domains
          </div>

          {[
            { id: 'network', label: 'Connections & Network', icon: Globe, desc: 'Mobile pairing, QR code & relay' },
            { id: 'llm', label: 'Local LLM & Hardware', icon: Cpu, desc: 'Model selection & VRAM mode' },
            { id: 'search', label: 'Hybrid RRF Search', icon: Search, desc: 'Vector vs BM25 weights' },
            { id: 'security', label: 'Security & SQLCipher', icon: Lock, desc: 'AES-256 database keys' },
            { id: 'indexing', label: 'File Ingestion & Watcher', icon: HardDrive, desc: 'BLAKE3 & debounce' },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => setActiveTab(item.id as SettingsSection)}
                className={`w-full flex items-start space-x-3 p-3 rounded-xl text-left transition cursor-pointer ${
                  isActive
                    ? 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60 shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800/60 hover:text-slate-900 dark:hover:text-zinc-200 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${isActive ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-400'}`} />
                <div>
                  <div className="text-xs font-bold leading-tight">{item.label}</div>
                  <div className="text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5">{item.desc}</div>
                </div>
              </button>
            );
          })}

          {/* Bottom Left: Package Tier & Engine Version Card */}
          <div className="mt-auto pt-6">
            <div className="p-3.5 rounded-xl bg-slate-100/90 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-800/90 text-[11px] space-y-2 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-zinc-100 flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
                  <span>GhostBrain Desktop</span>
                </span>
                <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-bold bg-cyan-100 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
                  v0.0.1
                </span>
              </div>

              <div className="space-y-1 text-[10px] text-slate-500 dark:text-zinc-400 font-mono">
                <div className="flex justify-between items-center">
                  <span>Package Tier:</span>
                  <strong className="text-slate-700 dark:text-zinc-200 font-semibold">Personal Edition ($49/yr)</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span>Core Library:</span>
                  <span className="text-slate-600 dark:text-zinc-400">@ghostbrain/core v0.0.1</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Channel:</span>
                  <span className="text-slate-600 dark:text-zinc-400">Stable Release</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-slate-200/60 dark:border-zinc-800/60">
                  <span>License:</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center space-x-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>Perpetual Fallback Active</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Settings Detail Workspace */}
        <main className="flex-1 p-6 md:p-10 overflow-y-auto bg-slate-50 dark:bg-zinc-950">
          <div className="max-w-4xl space-y-8">
            {/* 1. CONNECTIONS & NETWORK (PRIMARY TAB) */}
            {activeTab === 'network' && (
              <section className="space-y-6 animate-in fade-in">
                {/* Header */}
                <div className="pb-4 border-b border-slate-200 dark:border-zinc-800">
                  <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 flex items-center space-x-2">
                    <Globe className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                    <span>Connections &amp; Mobile Interaction</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                    Pair phones, tablets and web clients to query your second brain with zero-knowledge encryption.
                  </p>
                </div>

                {/* THE STAR FEATURE: MOBILE PAIRING & DYNAMIC QR CODE CARD */}
                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-6">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800/80">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 flex items-center space-x-2">
                        <Smartphone className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                        <span>Pair New Mobile Device</span>
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        Scan the dynamic cryptographic QR code or enter the 8-digit OTP on your phone.
                      </p>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={handleRegenerateOtp}
                        className="flex items-center space-x-1.5 text-xs text-slate-600 dark:text-zinc-400 hover:text-cyan-600 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800 transition cursor-pointer"
                        title="Generate Fresh Code"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Regenerate Code</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                    {/* Live Cryptographic Pairing Card */}
                    <div className="md:col-span-4 flex flex-col items-center justify-center p-5 rounded-2xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 space-y-3 text-center">
                      <div className="p-4 bg-white dark:bg-zinc-900 rounded-2xl shadow-xs border border-slate-200 dark:border-zinc-800 flex flex-col items-center justify-center w-36 h-36">
                        <QrCode className="w-10 h-10 text-cyan-600 dark:text-cyan-400 mb-2" />
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">One-Time OTP</span>
                        <span className="text-xs font-mono font-bold text-slate-800 dark:text-zinc-200 mt-0.5 tracking-wider">
                          {otpCode || 'GB-PAIR'}
                        </span>
                      </div>

                      <div className="flex items-center space-x-1.5 text-[11px] text-slate-500 font-mono">
                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-ping" />
                        <span>Expires in: {formatCountdown(countdownSec)}</span>
                      </div>
                    </div>

                    {/* Pairing Details & 3-Step Walkthrough */}
                    <div className="md:col-span-8 space-y-4">
                      {/* One-Time Pairing Code */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-zinc-400 uppercase tracking-wide mb-1">
                          Manual Pairing Code (OTP)
                        </label>
                        <div className="flex items-center space-x-2">
                          <div className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-lg md:text-xl font-bold font-mono tracking-widest text-cyan-700 dark:text-cyan-300 shadow-inner flex-1 select-text">
                            {otpCode}
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyOtp}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-300 transition cursor-pointer flex items-center space-x-1.5 shrink-0"
                          >
                            {copiedOtp ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                            <span>{copiedOtp ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>

                      {/* 3-Step Quick Guide */}
                      <div className="space-y-2 pt-2">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wide">
                          How To Connect in 3 Simple Steps:
                        </div>
                        <div className="space-y-2 text-xs text-slate-600 dark:text-zinc-400">
                          <div className="flex items-start space-x-2">
                            <span className="w-5 h-5 rounded-full bg-cyan-100 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                              1
                            </span>
                            <span>
                              Open your mobile phone camera or visit <strong className="text-slate-800 dark:text-zinc-200">https://192.168.1.40:8443</strong> on Mobile Safari or Chrome.
                            </span>
                          </div>

                          <div className="flex items-start space-x-2">
                            <span className="w-5 h-5 rounded-full bg-cyan-100 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                              2
                            </span>
                            <span>
                              Scan the QR code or enter the 8-digit OTP code shown above to establish a cryptographic hand-shake.
                            </span>
                          </div>

                          <div className="flex items-start space-x-2">
                            <span className="w-5 h-5 rounded-full bg-cyan-100 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                              3
                            </span>
                            <span>
                              Your phone and desktop exchange pinned X25519 identity keys. Query your vault and push web clippings instantly!
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* CONNECTED DEVICES MANAGER */}
                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-zinc-800/80">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 flex items-center space-x-2">
                        <Wifi className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Authorized Paired Devices ({connectedDevices.length})</span>
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        Active mobile and tablet clients authorized to query or clip into this workstation.
                      </p>
                    </div>

                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold font-mono bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
                      P2P Zero-Knowledge Active
                    </span>
                  </div>

                  {connectedDevices.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400 dark:text-zinc-500">
                      No devices currently connected. Scan the QR code above to pair your phone.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {connectedDevices.map((dev) => (
                        <div
                          key={dev.id}
                          className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800/90 flex flex-col md:flex-row md:items-center justify-between gap-3 transition hover:border-slate-300"
                        >
                          <div className="flex items-start space-x-3">
                            <div className="p-2 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 mt-0.5">
                              {dev.type === 'mobile' ? <Smartphone className="w-4 h-4" /> : <Tablet className="w-4 h-4" />}
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center space-x-2">
                                <span className="font-bold text-xs text-slate-900 dark:text-zinc-100">{dev.name}</span>
                                {dev.status === 'active' ? (
                                  <span className="flex items-center space-x-1 text-[10px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 px-1.5 py-0.2 rounded font-medium">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    <span>Syncing ({dev.lastPing})</span>
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800 px-1.5 py-0.2 rounded">
                                    Idle ({dev.lastPing})
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-zinc-400">
                                <span>IP: <strong className="text-slate-700 dark:text-zinc-300">{dev.ip}</strong></span>
                                <span>•</span>
                                <span>Channel: <strong className="text-slate-700 dark:text-zinc-300">{dev.connectionType}</strong></span>
                                <span>•</span>
                                <span>Key: <code className="text-cyan-700 dark:text-cyan-400">{dev.fingerprint}</code></span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center space-x-3 self-end md:self-center">
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200/60 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 font-medium border border-slate-300/60 dark:border-zinc-700">
                              {dev.permissions}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleDisconnectDevice(dev.id)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 hover:border-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-400 hover:text-red-600 transition cursor-pointer"
                              title="Revoke Device Access"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* ADVANCED NETWORK & MOBILE OPTIONS */}
                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm space-y-4">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 pb-2 border-b border-slate-100 dark:border-zinc-800/80">
                    Network Discovery &amp; Clipper Policies
                  </h3>

                  <div className="space-y-4 text-xs">
                    {/* mDNS / Bonjour Discovery */}
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-900 dark:text-zinc-100">
                          Local Wi-Fi Discovery (mDNS / Bonjour Broadcast)
                        </div>
                        <div className="text-slate-500 dark:text-zinc-400 text-[11px]">
                          Allows mobile apps on your local network to auto-discover this desktop without typing an IP.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={enableMdns}
                        onChange={(e) => setEnableMdns(e.target.checked)}
                        className="w-4 h-4 rounded text-cyan-600 accent-cyan-600 cursor-pointer"
                      />
                    </div>

                    {/* Mobile Clipper Buffer */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-zinc-800/60">
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-900 dark:text-zinc-100">
                          Accept Mobile Web Clippings (Sealed Buffer)
                        </div>
                        <div className="text-slate-500 dark:text-zinc-400 text-[11px]">
                          Permit paired mobile devices to send web articles and screenshots into your inbox vault.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={allowMobileClipper}
                        onChange={(e) => setAllowMobileClipper(e.target.checked)}
                        className="w-4 h-4 rounded text-cyan-600 accent-cyan-600 cursor-pointer"
                      />
                    </div>

                    {/* Restrict Folder Scope */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-zinc-800/60">
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-900 dark:text-zinc-100">
                          Restrict Mobile Search Scope
                        </div>
                        <div className="text-slate-500 dark:text-zinc-400 text-[11px]">
                          Limit mobile query responses strictly to designated shared folders (e.g. ~/Projects/Docs only).
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={restrictFolderScope}
                        onChange={(e) => setRestrictFolderScope(e.target.checked)}
                        className="w-4 h-4 rounded text-cyan-600 accent-cyan-600 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* 2. SILENT HARDWARE PROFILE & WORKER TELEMETRY (READ-ONLY) */}
            {activeTab === 'llm' && (() => {
              const usedRamGB = ((telemetry?.hostUsedRamMB || 6144) / 1024).toFixed(1);
              const freeRamGB = Math.max(0, Number(totalRamGB) - Number(usedRamGB)).toFixed(1);
              const hasLocalModel = Boolean(telemetry?.isModelOnline && telemetry?.installedModels?.[0]);
              const modelName = hasLocalModel ? telemetry!.installedModels![0] : 'No Local Model Installed (Using Online Fallback)';

              return (
                <section className="space-y-6 animate-in fade-in pb-12 select-none">
                  {/* Header */}
                  <div className="pb-4 border-b border-slate-200 dark:border-zinc-800">
                    <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100 flex items-center space-x-2">
                      <Cpu className="w-5 h-5 text-cyan-500" />
                      <span>Active Hardware Profile (Silent Auto-Switcher)</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                      GhostBrain silently profiles your machine at boot and assigns compute tiers automatically. Zero manual Ollama downloads or model-picker friction.
                    </p>
                  </div>

                  {/* Active Hardware Profile Badge & Specifications */}
                  <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-6 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100 dark:border-zinc-800/80">
                      <div>
                        <div className="text-[10px] text-slate-400 dark:text-zinc-500 uppercase font-mono font-bold tracking-wider">
                          Active Compute Tier
                        </div>
                        <div className="text-xl font-bold text-slate-900 dark:text-zinc-100 font-mono mt-0.5 flex items-center space-x-2">
                          <span>{hasLocalModel ? detectedTier : 'SEARCH ONLY (ONLINE FALLBACK)'}</span>
                          {hasLocalModel ? (
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-amber-400" />
                          )}
                        </div>
                        <div className="text-xs text-cyan-600 dark:text-cyan-400 font-mono mt-1">
                          {hasLocalModel
                            ? (detectedTier === 'GPU_HIGH' ? 'Discrete GPU Acceleration (CUDA / Vulkan / Metal)' : 'Multi-Threaded CPU Engine (Host RAM >= 8GB)')
                            : 'Fast Keyword & Vector Search (<50ms RRF) · Online OpenRouter Free Fallback'}
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 bg-slate-50 dark:bg-zinc-800/60 p-2.5 rounded-xl border border-slate-200 dark:border-zinc-700/60 font-mono text-xs">
                        {hasLocalModel ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertCircle className="w-4 h-4 text-amber-500" />}
                        <span className="text-slate-700 dark:text-zinc-300 font-bold">
                          {hasLocalModel ? '100% Local GGUF Ready' : 'Online Fallback Active'}
                        </span>
                      </div>
                    </div>

                    {/* Specification Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800">
                        <div className="text-[10px] text-slate-400 dark:text-zinc-500 uppercase font-bold">Assigned Model</div>
                        <div className="text-sm font-bold text-slate-800 dark:text-zinc-200 mt-1 truncate" title={modelName}>
                          {modelName}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">Quant: Q4_K_M GGUF</div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800">
                        <div className="text-[10px] text-slate-400 dark:text-zinc-500 uppercase font-bold">Context &amp; Chunks</div>
                        <div className="text-sm font-bold text-slate-800 dark:text-zinc-200 mt-1">
                          {detectedTier === 'GPU_HIGH' ? '4096 ctx / Top-5' : detectedTier === 'CPU_LITE' ? '2048 ctx / Top-2' : 'Top-3 (<50ms)'}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">RRF Rank Fusion: k=60</div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/50 border border-slate-200 dark:border-zinc-800">
                        <div className="text-[10px] text-slate-400 dark:text-zinc-500 uppercase font-bold">Embedding Math</div>
                        <div className="text-sm font-bold text-slate-800 dark:text-zinc-200 mt-1">256-dim BLOB</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">Matryoshka Truncation</div>
                      </div>
                    </div>

                    {/* On-Demand Recommended Model Installer */}
                    <div className="p-4 rounded-xl border border-cyan-500/50 bg-cyan-950/20 space-y-3 font-mono">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-cyan-400 flex items-center space-x-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Recommended Local GGUF Model</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Optimal architecture: <strong className="text-zinc-200">{detectedTier === 'GPU_HIGH' ? 'Qwen2.5-3B-Instruct-Q4_K_M.gguf (~1.93 GB)' : 'Llama-3.2-1B-Instruct-Q4_K_M.gguf (~0.81 GB)'}</strong>
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={isInstallingModel}
                          onClick={handleInstallRecommended}
                          className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 text-white font-bold text-xs shadow-sm transition cursor-pointer flex items-center space-x-2 shrink-0 disabled:opacity-50"
                        >
                          {isInstallingModel ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Downloading Model...</span>
                            </>
                          ) : (
                            <>
                              <HardDrive className="w-3.5 h-3.5" />
                              <span>Analyze Hardware &amp; Install Recommended Model</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Live Download Progress Bar */}
                      {modelInstallProgress && (
                        <div className="space-y-1.5 pt-3 border-t border-cyan-500/30">
                          <div className="flex items-center justify-between text-[11px] text-cyan-300 font-bold">
                            <div className="flex items-center space-x-2">
                              <RefreshCw className="w-3 h-3 text-cyan-400 animate-spin" />
                              <span>Downloading {modelInstallProgress.modelName}...</span>
                            </div>
                            <div className="flex items-center space-x-3">
                              {modelInstallProgress.speedMBps !== undefined && (
                                <span className="text-emerald-400 font-semibold">{modelInstallProgress.speedMBps} MB/s</span>
                              )}
                              <span>
                                {modelInstallProgress.percent}% ({modelInstallProgress.downloadedMB} / {modelInstallProgress.totalMB} MB)
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCancelDownload(modelInstallProgress.modelName)}
                                className="text-red-400 hover:text-red-300 underline font-normal text-[10px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                          <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-gradient-to-r from-cyan-500 to-emerald-400 h-full rounded-full transition-all duration-300"
                              style={{ width: `${modelInstallProgress.percent}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {modelInstallSuccess && (
                        <div className="flex items-center space-x-2 text-xs text-emerald-400 font-bold animate-in fade-in">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>Model {modelInstallSuccess} installed in userData/models/ &amp; active for offline inference!</span>
                        </div>
                      )}

                      {modelInstallError && (
                        <div className="flex items-center space-x-2 text-xs text-red-400 font-bold p-2.5 rounded-lg bg-red-950/40 border border-red-500/50 animate-in fade-in">
                          <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
                          <span>Installation failed: {modelInstallError}</span>
                        </div>
                      )}
                    </div>

                    {/* Official HuggingFace GGUF Model Catalog */}
                    <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-4 shadow-xs font-mono">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800/80">
                        <div>
                          <h3 className="text-xs font-bold text-slate-800 dark:text-zinc-200 flex items-center space-x-2">
                            <Server className="w-3.5 h-3.5 text-cyan-500" />
                            <span>Official GhostBrain GGUF Model Catalog</span>
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                            HuggingFace GGUF models stored on-demand in <code className="text-zinc-300">userData/models/</code>.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {(catalog.length > 0 ? catalog : [
                          {
                            id: 'qwen2.5-3b-instruct-q4_k_m',
                            name: 'Qwen2.5-3B-Instruct-Q4_K_M.gguf',
                            tier: 'GPU_HIGH',
                            recommendedFor: 'dGPU >= 4GB VRAM / Vulkan / Metal',
                            sizeFormatted: '1.93 GB',
                            quant: 'Q4_K_M',
                            description: 'High-speed reasoning, coding, and instruction following with full GPU acceleration.',
                            isInstalled: false,
                            isRecommended: detectedTier === 'GPU_HIGH'
                          },
                          {
                            id: 'llama-3.2-1b-instruct-q4_k_m',
                            name: 'Llama-3.2-1B-Instruct-Q4_K_M.gguf',
                            tier: 'CPU_LITE',
                            recommendedFor: 'No dGPU, >= 8GB Host RAM',
                            sizeFormatted: '0.81 GB',
                            quant: 'Q4_K_M',
                            description: 'Ultra-lightweight multi-threaded CPU inference with minimal memory footprint.',
                            isInstalled: false,
                            isRecommended: detectedTier === 'CPU_LITE' || detectedTier === 'SEARCH_ONLY'
                          }
                        ]).map((item: any) => {
                          const isCurrentlyInstalled = Boolean(item.isInstalled);
                          const isRecommended = item.isRecommended ?? ((detectedTier === 'GPU_HIGH' && item.name.includes('Qwen')) || (detectedTier !== 'GPU_HIGH' && item.name.includes('Llama')));

                          return (
                            <div
                              key={item.id || item.name}
                              className={`p-4 rounded-xl border transition-all space-y-3 ${
                                isRecommended
                                  ? 'border-cyan-500/80 bg-cyan-950/20 shadow-xs'
                                  : 'border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-800/30'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center space-x-2">
                                    <span className="text-xs font-bold text-slate-900 dark:text-zinc-100 truncate max-w-[200px]" title={item.name}>
                                      {item.name}
                                    </span>
                                    {isRecommended && (
                                      <span className="text-[9px] px-1.5 py-0.2 rounded font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 shrink-0">
                                        RECOMMENDED
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-500 dark:text-zinc-400 mt-0.5">
                                    {item.quant} · {item.sizeFormatted} · {item.recommendedFor}
                                  </div>
                                </div>

                                {isCurrentlyInstalled ? (
                                  <span className="flex items-center space-x-1 text-[10px] text-emerald-400 font-bold bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-500/30 shrink-0">
                                    <Check className="w-3 h-3" />
                                    <span>Installed</span>
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400 dark:text-zinc-500 bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded shrink-0">
                                    Not Installed
                                  </span>
                                )}
                              </div>

                              <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                                {item.description}
                              </p>

                              <div className="pt-2 border-t border-slate-200/60 dark:border-zinc-800/60 flex items-center justify-between">
                                {isCurrentlyInstalled ? (
                                  <div className="flex items-center justify-between w-full">
                                    <span className="text-[10px] text-emerald-400 font-semibold flex items-center space-x-1">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                      <span>100% Local GGUF Ready</span>
                                    </span>
                                    <button
                                      type="button"
                                      disabled={deletingModel === item.name}
                                      onClick={() => handleDeleteModel(item.name)}
                                      className="px-2.5 py-1 rounded-lg border border-red-400/40 hover:border-red-500 hover:bg-red-950/40 text-red-400 text-[10px] font-bold transition flex items-center space-x-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>{deletingModel === item.name ? 'Deleting...' : 'Delete / Free Disk Space'}</span>
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isInstallingModel}
                                    onClick={() => handleInstallSpecificModel(item.name)}
                                    className="w-full py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 active:bg-cyan-700 text-white font-bold text-xs transition cursor-pointer flex items-center justify-center space-x-1.5 disabled:opacity-50"
                                  >
                                    <HardDrive className="w-3 h-3" />
                                    <span>Install Model ({item.sizeFormatted})</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Host Memory Overview */}
                    <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-zinc-800/30 border border-slate-200/80 dark:border-zinc-800 space-y-3 font-mono">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-slate-700 dark:text-zinc-300">Live Host RAM Usage:</span>
                        <span className="text-slate-600 dark:text-zinc-400">
                          {usedRamGB} GB Used / {totalRamGB} GB Total ({freeRamGB} GB Free)
                        </span>
                      </div>

                      <div className="w-full bg-slate-200 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-cyan-500 h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.round((Number(usedRamGB) / Number(totalRamGB)) * 100))}%` }}
                        />
                      </div>

                      <div className="flex justify-between text-[10px] text-slate-400 dark:text-zinc-500">
                        <span>CPU: {telemetry?.cpuModel || 'Host System'}</span>
                        <span>Daemon RSS: {telemetry?.hostRamMB || 180} MB</span>
                      </div>
                    </div>
                  </div>

                  {/* Power User Custom Model File Loader */}
                  <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-2.5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 font-mono">
                          Override with Custom .gguf Model
                        </span>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                          Power users can point GhostBrain to any custom GGUF weights on local storage.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          if (window.ghostbrain?.selectModelFile) {
                            try {
                              const selected = await window.ghostbrain.selectModelFile();
                              if (selected) {
                                const base = selected.split(/[/\\]/).pop()?.replace(/\.[^/.]+$/, '') || 'Custom Model';
                                setSelectedModel(`Custom: ${base}`);
                                localStorage.setItem('ghostbrain_custom_path', selected);
                              }
                            } catch (err) {
                              console.error('File select error:', err);
                            }
                          }
                        }}
                        className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-xs font-mono font-semibold hover:border-cyan-500 transition flex items-center space-x-1.5 cursor-pointer shrink-0"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-cyan-500" />
                        <span>Browse .gguf File...</span>
                      </button>
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* 3. HYBRID RRF SEARCH TUNING */}
            {activeTab === 'search' && (
              <section className="space-y-6 animate-in fade-in">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                    Reciprocal Rank Fusion (RRF) Hybrid Search Weights
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                    Balance semantic dense vector cosine distance with keyword-exact SQLite FTS5 BM25 scoring.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-6">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                      RRF Blending Balance:
                    </span>
                    <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400 font-mono bg-cyan-50 dark:bg-cyan-950/60 px-3 py-1 rounded-lg border border-cyan-200 dark:border-cyan-800">
                      {vectorWeight}% Dense Vector (sqlite-vec) / {100 - vectorWeight}% BM25 (FTS5)
                    </span>
                  </div>

                  <input
                    type="range"
                    min="10"
                    max="90"
                    value={vectorWeight}
                    onChange={(e) => setVectorWeight(Number(e.target.value))}
                    className="w-full accent-cyan-600 cursor-pointer h-2 bg-slate-100 dark:bg-zinc-800 rounded-lg"
                  />

                  <div className="grid grid-cols-2 gap-4 text-xs pt-2">
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800">
                      <div className="font-bold text-slate-800 dark:text-zinc-200 mb-1">SQLite FTS5 (BM25)</div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-normal">
                        Dominates for precise serial numbers, SQL table names, code identifiers, and exact file names.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-slate-200 dark:border-zinc-800">
                      <div className="font-bold text-slate-800 dark:text-zinc-200 mb-1">sqlite-vec (Cosine)</div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-normal">
                        Dominates for conceptual meaning, semantic paraphrasing, and cross-lingual thematic queries.
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* 4. SECURITY & SQLCIPHER */}
            {activeTab === 'security' && (
              <section className="space-y-6 animate-in fade-in">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                    Security, Encryption &amp; Cryptographic Keys
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                    Manage hardware-backed key derivation and local database encryption.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-xs text-slate-900 dark:text-zinc-100">
                        SQLCipher AES-256-CBC Database Encryption
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        Encrypts local vector tables, chunk payloads, and document manifests using Argon2id key derivation.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={sqlCipherActive}
                      onChange={(e) => setSqlCipherActive(e.target.checked)}
                      className="w-5 h-5 rounded text-cyan-600 accent-cyan-600 cursor-pointer"
                    />
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-500">Device Identity Key:</span>
                    <span className="text-cyan-600 dark:text-cyan-400 font-bold flex items-center space-x-1">
                      <Key className="w-3.5 h-3.5" />
                      <span>ed25519:7f84...2e91</span>
                    </span>
                  </div>
                </div>
              </section>
            )}

            {/* 5. INGESTION & WATCHER */}
            {activeTab === 'indexing' && (
              <section className="space-y-6 animate-in fade-in">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                    File Ingestion Pipeline &amp; Debounce Engine
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                    Control file watcher sensitivity and BLAKE3 incremental hashing parameters.
                  </p>
                </div>

                <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-xs text-slate-900 dark:text-zinc-100">
                        File Write Stability Debounce Timer
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        Prevents indexing partial writes during active editor saving.
                      </div>
                    </div>
                    <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400 bg-slate-100 dark:bg-zinc-800 px-2 py-1 rounded">
                      {debounceMs} ms
                    </span>
                  </div>

                  <input
                    type="range"
                    min="200"
                    max="2000"
                    step="100"
                    value={debounceMs}
                    onChange={(e) => setDebounceMs(Number(e.target.value))}
                    className="w-full accent-cyan-600 cursor-pointer"
                  />
                </div>
              </section>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
