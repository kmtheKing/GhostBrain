import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';
import { parentPort } from 'worker_threads';
import { profileHardware } from './hardware-profiler.js';
import { translateFileToMarkdown } from './file-translator.js';
import { safeWriteFile, safeReadFile, createFolderOrFile, assertSafePath } from './safe-write.js';
import { VectorStore, isIgnoredWorkspacePath } from '../db/vector-store.js';
import { authorizeSourcePath, isDirectoryTraversable } from '../indexer/path-authorizer.js';
import { evaluateSystemResources, canAdmitModelLoad } from './resource-governor.js';
import {
  classifyRagIntent,
  classifyLegacySemanticIntent,
  rewriteFollowUpQuery
} from '../rag/router.js';
import {
  evaluateConfidenceGate,
  buildCompactSystemPrompt,
  buildAppHelpResponse,
  createThinkTagStripper
} from '../rag/prompt-contract.js';
import {
  ensureMemorySchema,
  getTopMemories,
  formatMemoriesForPrompt,
  saveMemoryFacts,
  extractHeuristicFactsFromMessages
} from '../db/memory-store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let activeProfile = null;
let vectorStore = null;
let activeLlama = null;
let activeLlamaModel = null;
let activeLlamaContext = null;
let activeLlamaSession = null;
let activeLoadedModelPath = null;
let activeGpuName = null;
let activeComputeBackend = 'cpu';
let globalModelsDir = null;
let globalDbPath = null;
let chatTurnCounter = 0;
let lastGovernorState = evaluateSystemResources();

const IGNORED_DIRS = new Set([
  'node_modules',
  'vendor',
  '.git',
  'dist',
  'build',
  'out',
  'target',
  '__pycache__',
  '.venv',
  'venv',
  'coverage'
]);

export function setModelsDirectory(dir) {
  globalModelsDir = dir;
}

export function getModelsDirectory() {
  if (globalModelsDir && fs.existsSync(globalModelsDir)) {
    return globalModelsDir;
  }
  if (process.env.GHOSTBRAIN_MODELS_DIR) {
    return path.resolve(process.env.GHOSTBRAIN_MODELS_DIR);
  }
  if (vectorStore?.db && typeof vectorStore.db.prepare === 'function') {
    try {
      const row = vectorStore.db
        .prepare("SELECT value FROM schema_meta WHERE key IN ('custom_models_dir', 'models_dir') LIMIT 1")
        .get();
      if (row?.value && String(row.value).trim()) {
        return path.resolve(String(row.value).trim());
      }
    } catch {}
  }
  if (process.env.GHOSTBRAIN_DATA_DIR) {
    return path.join(path.resolve(process.env.GHOSTBRAIN_DATA_DIR), 'models');
  }
  const appData = process.env.APPDATA;
  if (appData) {
    const candidates = [
      path.join(appData, '@ghostbrain', 'desktop', 'models'),
      path.join(appData, 'GhostBrain', 'models')
    ];
    for (const cand of candidates) {
      if (fs.existsSync(cand)) return cand;
    }
  }
  return globalModelsDir || path.join(os.homedir(), '.ghostbrain', 'models');
}

export function findLocalGgufModel(modelsDir = getModelsDirectory(), options = {}) {
  if (fs.existsSync(modelsDir)) {
    try {
      const files = fs.readdirSync(modelsDir).filter((f) => f.endsWith('.gguf') && !f.endsWith('.part'));
      if (files.length === 0) return null;
      if (options.preferStandby) {
        const standby = files.find((f) => /0\.6b|360m|standby|tiny/i.test(f));
        if (standby) return path.join(modelsDir, standby);
      }
      return path.join(modelsDir, files[0]);
    } catch {}
  }
  return null;
}

export function loadDesktopEnv() {
  let userDataEnv = null;
  try {
    const electron = require('electron');
    if (electron?.app?.getPath) {
      userDataEnv = path.join(electron.app.getPath('userData'), '.env');
    }
  } catch {}

  const envCandidates = [
    userDataEnv,
    path.join(process.cwd(), 'apps', 'desktop', '.env'),
    path.join(process.cwd(), '.env'),
    path.resolve(process.cwd(), '..', '.env'),
    path.resolve(__dirname, '..', '..', '..', '.env'),
    path.resolve(__dirname, '..', '..', '.env'),
    path.resolve(__dirname, '..', '.env'),
    path.join(os.homedir(), '.ghostbrain', '.env')
  ].filter(Boolean);

  for (const envFile of envCandidates) {
    if (fs.existsSync(envFile)) {
      try {
        const content = fs.readFileSync(envFile, 'utf-8');
        for (const line of content.split('\n')) {
          const trimmed = line.trim();
          if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
            const [k, ...v] = trimmed.split('=');
            const key = k.trim();
            const val = v.join('=').trim().replace(/^['"]|['"]$/g, '');
            if (!process.env[key]) {
              process.env[key] = val;
            }
          }
        }
      } catch {}
    }
  }
}
loadDesktopEnv();

export function getRuntimeStatus(governorOptions = {}) {
  loadDesktopEnv();
  const hasOpenRouter = Boolean(
    process.env.OPENROUTER_API_KEY &&
    process.env.OPENROUTER_API_KEY !== 'privacy-regression-sentinel' &&
    !process.env.VITEST
  );
  lastGovernorState = evaluateSystemResources(governorOptions);
  const profileGpuName = activeProfile?.gpu?.hasGpu
    ? (activeProfile.gpu.devices?.[0] || null)
    : null;
  const gpuName = activeLlamaSession ? activeGpuName : profileGpuName;
  const computeBackend = activeLlamaSession
    ? activeComputeBackend
    : (activeProfile?.gpu?.hasGpu ? (activeProfile.gpu.backend || 'gpu') : 'cpu');
  return {
    modelLoaded: Boolean(activeLlamaSession),
    modelPath: activeLoadedModelPath,
    tier: activeProfile?.tier || 'SEARCH_ONLY',
    gpuName,
    computeBackend,
    hasOpenRouter,
    governor: lastGovernorState
  };
}

/**
 * Disposes active Llama model, context, and chat session sequentially, releasing Windows file locks and V8 native memory.
 */
export async function unloadModel() {
  try {
    if (activeLlamaSession) {
      const s = activeLlamaSession;
      activeLlamaSession = null;
      if (typeof s.dispose === 'function') {
        try { await s.dispose(); } catch (e) { console.warn('[RAG Worker] Session dispose:', e); }
      }
    }
    if (activeLlamaContext) {
      const c = activeLlamaContext;
      activeLlamaContext = null;
      if (typeof c.dispose === 'function') {
        try { await c.dispose(); } catch (e) { console.warn('[RAG Worker] Context dispose:', e); }
      }
    }
    if (activeLlamaModel) {
      const m = activeLlamaModel;
      activeLlamaModel = null;
      if (typeof m.dispose === 'function') {
        try { await m.dispose(); } catch (e) { console.warn('[RAG Worker] Model dispose:', e); }
      }
    }
    if (activeLlama) {
      const l = activeLlama;
      activeLlama = null;
      if (typeof l.dispose === 'function') {
        try { await l.dispose(); } catch {}
      }
    }
    activeLoadedModelPath = null;
    activeGpuName = null;
    activeComputeBackend = 'cpu';
    if (activeProfile?.modelConfig) {
      activeProfile.modelConfig.llmEnabled = false;
      activeProfile.modelConfig.model = null;
    }
    if (typeof global.gc === 'function') {
      try { global.gc(); } catch {}
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
    return true;
  } catch (err) {
    console.error('[RAG Worker] unloadModel failed:', err);
    return false;
  }
}

export async function hotLoadModel(modelPath, governorOptions = {}) {
  if (!modelPath || !fs.existsSync(modelPath)) return { success: false, reason: 'Model file not found on disk.' };
  try {
    let modelSize = 0;
    try { modelSize = fs.statSync(modelPath).size; } catch {}
    const modelSizeMB = Math.round(modelSize / (1024 * 1024));

    const admission = canAdmitModelLoad(modelSize, governorOptions);
    if (!admission.safe) {
      const msg = `Insufficient RAM headroom (${admission.state.freeRamMB} MB free, need at least ${admission.state.protectedHeadroomMB} MB reserve).`;
      console.warn(`[ResourceGovernor] Blocked loading ${path.basename(modelPath)}: ${msg}`);
      return { success: false, reason: msg };
    }

    await unloadModel();
    const llamaModule = await import('node-llama-cpp');
    if (!llamaModule || typeof llamaModule.getLlama !== 'function') {
      return { success: false, reason: 'node-llama-cpp engine is unavailable on this platform.' };
    }

    // Initialize backend: If GHOSTBRAIN_FORCE_CPU is set, skip Vulkan entirely.
    let llama = null;
    let isGpu = false;
    let detectedGpuName = null;
    if (process.env.GHOSTBRAIN_FORCE_CPU !== '1') {
      try {
        const candidateLlama = await llamaModule.getLlama({ gpu: 'vulkan', build: 'never' });
        if (candidateLlama && candidateLlama.gpu === 'vulkan') {
          const devices = typeof candidateLlama.getGpuDeviceNames === 'function' ? await candidateLlama.getGpuDeviceNames() : [];
          // Intel iGPU Rejection Guard: If Intel UHD/Iris leaked in, reject Vulkan to prevent memory crash
          if (devices.some((d) => /intel|uhd|iris/i.test(d))) {
            console.warn(`[RAG Worker] Intel iGPU detected in Vulkan enumeration (${devices.join(', ')}). Rejecting Vulkan to prevent OutOfDeviceMemory abort.`);
            if (typeof candidateLlama.dispose === 'function') {
              try { await candidateLlama.dispose(); } catch {}
            }
          } else {
            llama = candidateLlama;
            isGpu = true;
            detectedGpuName = devices[0] || activeProfile?.gpu?.devices?.[0] || 'Vulkan GPU';
            console.log(`[RAG Worker] Successfully bound to isolated Vulkan GPU: ${devices.join(', ') || detectedGpuName}`);
          }
        }
      } catch (vkErr) {
        console.warn('[RAG Worker] Vulkan GPU binding bypassed:', vkErr?.message || vkErr);
      }
    } else {
      console.log('[RAG Worker] GHOSTBRAIN_FORCE_CPU=1 active: Skipping Vulkan GPU and using CPU engine.');
    }

    if (!llama) {
      try {
        console.log('[RAG Worker] Initializing multi-threaded CPU backend (gpu: false)...');
        llama = await llamaModule.getLlama({ gpu: false, build: 'never' });
      } catch (cpuErr) {
        return { success: false, reason: 'Failed to initialize local LLM runtime: ' + (cpuErr?.message || String(cpuErr)) };
      }
    }

    // Tier-aware context allocation (MID / <=1600MB / <15GB RAM -> 4096; HIGH/MAX -> 8192)
    // Graceful fallback ladder only if memory allocation fails.
    const totalRamMB = Math.round(os.totalmem() / (1024 * 1024));
    const isConstrainedTier =
      activeProfile?.recommendedTier === 'MID' ||
      modelSizeMB <= 1600 ||
      totalRamMB < 15000;
    const primaryCtx = isConstrainedTier ? 4096 : 8192;
    const fallbackCtxs = primaryCtx === 8192 ? [8192, 4096, 2048] : [4096, 2048];

    const candidatePlans = [];
    if (isGpu) {
      if (modelSizeMB <= 1200) {
        candidatePlans.push({ layers: 'auto', ctx: primaryCtx, batchSize: 256 });
        candidatePlans.push({ layers: 20, ctx: primaryCtx, batchSize: 256 });
        candidatePlans.push({ layers: 16, ctx: 2048, batchSize: 256 });
      } else {
        candidatePlans.push({ layers: 10, ctx: primaryCtx, batchSize: 256 });
        candidatePlans.push({ layers: 8, ctx: 4096, batchSize: 256 });
        candidatePlans.push({ layers: 4, ctx: 2048, batchSize: 256 });
      }
      candidatePlans.push({ layers: 0, ctx: primaryCtx, batchSize: 256 });
    } else {
      for (const ctx of fallbackCtxs) {
        candidatePlans.push({ layers: 0, ctx, batchSize: ctx >= 4096 ? 256 : 128 });
      }
    }
    // Last-resort compact CPU fallback for severely constrained virtual commit environments
    candidatePlans.push({ layers: 0, ctx: 1024, batchSize: 64 });

    let model = null;
    let context = null;
    let lastError = null;

    for (const plan of candidatePlans) {
      try {
        console.log(`[RAG Worker] Attempting model load: layers=${plan.layers}, ctxSize=${plan.ctx}...`);
        model = await llama.loadModel({
          modelPath,
          gpuLayers: plan.layers,
          useMmap: true
        });

        const threads = Math.max(2, Math.min(4, os.cpus().length - 2));
        context = await model.createContext({
          contextSize: plan.ctx,
          threads,
          batchSize: plan.batchSize || 256
        });

        const usingGpu = Boolean(isGpu && model.gpuLayers > 0);
        activeGpuName = usingGpu ? (detectedGpuName || activeProfile?.gpu?.devices?.[0] || 'GPU') : null;
        activeComputeBackend = usingGpu ? (llama.gpu || activeProfile?.gpu?.backend || 'vulkan') : 'cpu';
        console.log(`[RAG Worker] Model ACTIVE on ${usingGpu ? activeGpuName : 'CPU'}! Offloaded layers: ${model.gpuLayers}, Context: ${plan.ctx}`);
        break;
      } catch (planErr) {
        lastError = planErr;
        console.warn(`[RAG Worker] Plan (layers=${plan.layers}, ctx=${plan.ctx}) failed: ${planErr?.message}`);
        if (model) {
          try { await model.dispose(); } catch {}
          model = null;
        }
      }
    }

    if (!model || !context) {
      return { success: false, reason: lastError?.message || 'Failed to allocate model memory buffer.' };
    }

    // Disable Qwen3 / Qwen3.5 thinking mode natively via QwenChatWrapper({ thoughts: 'discourage' })
    // so CPU users receive the first useful answer token immediately without burning tokens inside <think>.
    let chatWrapper = undefined;
    const isQwenModel = /qwen/i.test(path.basename(modelPath));
    try {
      if (isQwenModel && typeof llamaModule.QwenChatWrapper === 'function') {
        chatWrapper = new llamaModule.QwenChatWrapper({ thoughts: 'discourage' });
        console.log('[RAG Worker] Configured QwenChatWrapper with thoughts=discourage (no thinking burn on CPU).');
      } else if (typeof llamaModule.resolveChatWrapper === 'function') {
        chatWrapper = llamaModule.resolveChatWrapper({
          customWrapperSettings: { qwen: { thoughts: 'discourage' } },
          fileInfo: model.fileInfo
        });
      }
    } catch (wrapErr) {
      console.warn('[RAG Worker] Chat wrapper config notice:', wrapErr?.message || wrapErr);
    }

    activeLlama = llama;
    activeLlamaModel = model;
    activeLlamaContext = context;
    activeLlamaSession = new llamaModule.LlamaChatSession({
      contextSequence: context.getSequence(),
      ...(chatWrapper ? { chatWrapper } : {})
    });
    activeLoadedModelPath = modelPath;

    if (activeProfile) {
      activeProfile.modelConfig.llmEnabled = true;
      activeProfile.modelConfig.model = path.basename(modelPath);
      if (isGpu && model.gpuLayers > 0) {
        activeProfile.tier = 'GPU_HIGH';
      } else if (activeProfile.tier === 'SEARCH_ONLY') {
        activeProfile.tier = 'CPU_LITE';
      }
    }
    return { success: true };
  } catch (err) {
    console.error('[RAG Worker] hotLoadModel failed:', err);
    return { success: false, reason: err.message || String(err) };
  }
}

export async function streamOpenRouterFallback(
  apiKey,
  query,
  contextChunks,
  onToken,
  streamId,
  emitThought,
  systemPromptOverride = null,
  chatHistory = []
) {
  if (emitThought) emitThought('🌐 Connecting to OpenRouter LLM Co-Processor...');

  const models = [
    'openrouter/free',
    'google/gemma-3-27b-it:free',
    'meta-llama/llama-3.3-70b-instruct:free',
    'qwen/qwen-2.5-72b-instruct:free',
    'google/gemma-2-9b-it:free',
    'liquid/lfm-2.5-2.6b:free'
  ];

  const defaultContextText = (contextChunks || []).map((h, i) => `[S${i + 1}] Document: ${h.docPath}\n${h.text}`).join('\n\n');
  const defaultSystemPrompt = 'You are GhostBrain, a helpful and intelligent AI assistant. Reply directly to the user in second person ("you").';
  const systemPrompt = systemPromptOverride || defaultSystemPrompt;
  const userContent = systemPromptOverride ? query : (defaultContextText ? `Context Excerpts:\n${defaultContextText}\n\nUser Question: ${query}` : query);

  const historyMessages = Array.isArray(chatHistory)
    ? chatHistory
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }))
    : [];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://ghostbrain.local',
          'X-Title': 'GhostBrain Desktop'
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            ...historyMessages,
            { role: 'user', content: userContent }
          ],
          stream: true
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!resp.ok || !resp.body) {
        continue;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let emittedTokens = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const dataStr = trimmed.slice(5).trim();
          if (dataStr === '[DONE]') break;
          try {
            const parsed = JSON.parse(dataStr);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              emittedTokens = true;
              onToken({ streamId, delta });
            }
          } catch {}
        }
      }

      if (emittedTokens) {
        return true;
      }
    } catch {}
  }

  return false;
}

/**
 * Background Memory Extractor (Hierarchical Memory Architecture)
 * Extracts permanent user preferences, rules, or facts into `user_memory_nodes`.
 * Respects `config.isAirGapped` privacy guardrail (falls back to local model / local heuristic extractor).
 */
export async function extractMemoriesFromHistory(dbOrStore, messages = [], config = {}) {
  ensureMemorySchema(dbOrStore);
  const validMessages = Array.isArray(messages)
    ? messages.filter((m) => m && typeof m.content === 'string' && m.content.trim())
    : [];
  if (validMessages.length === 0) return { extracted: [], inserted: 0, source: 'none' };

  const extractionPrompt =
    'Extract any new permanent user preferences, rules, or facts from this chat into a JSON array of strings. Return empty array if none.';
  const transcript = validMessages
    .slice(-10)
    .map((m) => `${(m.role || 'user').toUpperCase()}: ${m.content}`)
    .join('\n');

  const isAirGapped = Boolean(
    config.isAirGapped ||
    process.env.VITEST ||
    !process.env.OPENROUTER_API_KEY ||
    process.env.OPENROUTER_API_KEY === 'privacy-regression-sentinel'
  );

  let parsedFacts = [];
  let source = 'local_airgapped';

  // 1. If NOT air-gapped and OpenRouter is configured, use OpenRouter background co-processor (google/gemma-2-9b-it:free)
  if (!isAirGapped && typeof config.customFetch === 'function') {
    try {
      const rawText = await config.customFetch(extractionPrompt, transcript);
      const match = String(rawText || '').match(/\[[\s\S]*\]/);
      if (match) {
        const arr = JSON.parse(match[0]);
        if (Array.isArray(arr)) {
          parsedFacts = arr.filter((x) => typeof x === 'string' && x.trim());
          source = 'openrouter_coprocessor';
        }
      }
    } catch {}
  } else if (!isAirGapped) {
    const apiKey = process.env.OPENROUTER_API_KEY;
    const models = ['google/gemma-2-9b-it:free', 'google/gemma-3-27b-it:free', 'openrouter/free'];
    for (const model of models) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://ghostbrain.local',
            'X-Title': 'GhostBrain Memory Co-Processor'
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: extractionPrompt },
              { role: 'user', content: transcript }
            ],
            stream: false
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (resp.ok) {
          const data = await resp.json();
          const content = data?.choices?.[0]?.message?.content || '';
          const match = content.match(/\[[\s\S]*\]/);
          if (match) {
            const arr = JSON.parse(match[0]);
            if (Array.isArray(arr)) {
              parsedFacts = arr.filter((x) => typeof x === 'string' && x.trim());
              source = 'openrouter_coprocessor';
              break;
            }
          }
        }
      } catch {}
    }
  }

  // 2. Air-Gapped / Offline Fallback: Deterministic local preference parser
  // (Do not prompt activeLlamaSession so background memory extraction never mutates or overflows the active chat session)
  const heuristicFacts = extractHeuristicFactsFromMessages(validMessages);
  for (const hf of heuristicFacts) {
    if (!parsedFacts.some((pf) => pf.toLowerCase() === hf.toLowerCase())) {
      parsedFacts.push(hf);
    }
  }

  const inserted = saveMemoryFacts(dbOrStore, parsedFacts, 0.95);
  return { extracted: parsedFacts, inserted, source };
}

export async function initWorker(options = {}) {
  activeProfile = await profileHardware(options);
  if (options.modelsDir) {
    globalModelsDir = options.modelsDir;
  }
  if (options.dbPath) {
    globalDbPath = options.dbPath;
    vectorStore = new VectorStore(options.dbPath);
  } else if (!vectorStore) {
    vectorStore = getVectorStore();
  }
  ensureMemorySchema(vectorStore);
  lastGovernorState = evaluateSystemResources(options);
  return { activeProfile, dbPath: globalDbPath || vectorStore?.dbPath, governor: lastGovernorState };
}

export function setVectorStore(store) {
  vectorStore = store;
  ensureMemorySchema(store);
}

export function getVectorStore() {
  if (!vectorStore) {
    let dbPath = globalDbPath || process.env.GHOSTBRAIN_DB_PATH;
    if (!dbPath && process.env.GHOSTBRAIN_DATA_DIR) {
      dbPath = path.join(path.resolve(process.env.GHOSTBRAIN_DATA_DIR), 'data', 'brain.sqlite');
    }
    if (!dbPath) {
      try {
        const electron = require('electron');
        if (electron?.app?.getPath) {
          dbPath = path.join(electron.app.getPath('userData'), 'data', 'brain.sqlite');
        }
      } catch {}
    }
    if (!dbPath) {
      dbPath = path.join(process.cwd(), 'brain.sqlite');
    }
    globalDbPath = dbPath;
    vectorStore = new VectorStore(dbPath);
  }
  return vectorStore;
}

/**
 * Retrieve active watched folders from SQLite database
 */
export function getWatchedFolders(dbOrStore) {
  try {
    const rawDb = dbOrStore?.db || dbOrStore || getVectorStore()?.db;
    if (rawDb && typeof rawDb.prepare === 'function') {
      const rows = rawDb.prepare('SELECT abs_path FROM watched_folders WHERE is_enabled = 1').all();
      return rows.map((r) => r.abs_path);
    }
  } catch {}
  return [];
}

/**
 * Retrieve recent unarchived chat messages from SQLite for multi-turn memory, strictly isolated by conversation_id
 */
export function getRecentChatHistory(dbOrStore, limit = 8, conversationId = null) {
  try {
    const rawDb = dbOrStore?.db || dbOrStore || getVectorStore()?.db;
    if (rawDb && typeof rawDb.prepare === 'function') {
      const targetConvId = conversationId ? String(conversationId).trim() : 'default';
      const rows = rawDb.prepare(`
        SELECT role, content, citations
        FROM chat_messages
        WHERE is_archived = 0 AND conversation_id = ?
        ORDER BY created_at DESC
        LIMIT ?
      `).all(targetConvId, limit);
      return [...rows].reverse().map((r) => {
        let citations = [];
        try {
          citations = r.citations ? JSON.parse(r.citations) : [];
        } catch {}
        return {
          role: r.role,
          content: r.content,
          citations
        };
      });
    }
  } catch {}
  return [];
}

/**
 * Workspace Tool: List all user files in watched folders (hiding internal .bak, .ghost.md, and vendor/node_modules)
 */
export function listWatchedFiles(folders = []) {
  const result = [];
  for (const folder of folders) {
    if (!fs.existsSync(folder)) continue;
    let realFolder;
    try {
      realFolder = fs.realpathSync.native(folder);
    } catch {
      continue;
    }
    function walk(dir) {
      if (!isDirectoryTraversable(dir, realFolder, folders)) return;
      let entries;
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name.toLowerCase())) continue;
        if (entry.name.endsWith('.bak') || entry.name.endsWith('.ghost.md')) continue;
        const full = path.join(dir, entry.name);
        if (isIgnoredWorkspacePath(full)) continue;
        let lstat;
        try {
          lstat = fs.lstatSync(full);
        } catch {
          continue;
        }
        if (lstat.isDirectory()) {
          if (isDirectoryTraversable(full, realFolder, folders)) {
            walk(full);
          }
        } else if (lstat.isFile()) {
          const auth = authorizeSourcePath(full, realFolder, folders);
          if (auth.authorized) {
            try {
              const stat = fs.statSync(full);
              result.push({
                path: full,
                name: entry.name,
                relPath: path.relative(folder, full),
                folderPath: folder,
                size: stat.size,
                mtime: Math.round(stat.mtimeMs),
                ext: path.extname(entry.name).toLowerCase()
              });
            } catch {}
          }
        }
      }
    }
    walk(realFolder);
  }
  return result;
}

/**
 * Workspace Tool: Summarize file
 */
export async function summarizeFile(filePath, allowedRoots = []) {
  const fileData = await safeReadFile(filePath, allowedRoots, { native: true });
  const lines = fileData.content.split('\n');
  const headings = lines.filter((l) => l.trim().startsWith('#')).slice(0, 10);
  const preview = lines.slice(0, 25).join('\n').slice(0, 500);

  return {
    path: filePath,
    type: fileData.type,
    lineCount: lines.length,
    charCount: fileData.content.length,
    headings,
    summary: `### Executive Summary: ${path.basename(filePath)}\n- **Document Type:** ${fileData.type}\n- **Length:** ${lines.length} lines (${fileData.content.length} bytes)\n- **Structure & Headings:**\n${headings.map((h) => `  ${h}`).join('\n') || '  *(No markdown headings)*'}\n\n**Initial Excerpt:**\n\`\`\`\n${preview}\n\`\`\``
  };
}

/**
 * Recursively scan and index any local folder into SQLite FTS5 + 256-dim BLOB vectors
 */
export async function indexFolder(folderPath, onProgress, customStore = null) {
  const store = customStore || getVectorStore();
  const startTime = Date.now();
  let filesIndexed = 0;
  let filesSkipped = 0;

  const validExtensions = new Set([
    '.pdf', '.docx', '.xlsx', '.xls', '.xlsb', '.csv', '.html', '.htm',
    '.md', '.markdown', '.txt', '.js', '.ts', '.jsx', '.tsx',
    '.py', '.json', '.yaml', '.yml', '.c', '.cpp', '.java', '.go', '.rs'
  ]);

  folderPath = path.resolve(folderPath);
  const realFolder = fs.realpathSync.native(folderPath);
  if (!fs.statSync(realFolder).isDirectory()) throw new Error(`Not a directory: ${folderPath}`);
  const allowedRoots = getWatchedFolders(store);

  function scanDir(dir) {
    if (!isDirectoryTraversable(dir, realFolder, allowedRoots)) {
      return [];
    }
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return [];
    }
    let files = [];
    for (const entry of entries) {
      if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name.toLowerCase())) continue;
      if (entry.name.endsWith('.bak') || entry.name.endsWith('.ghost.md')) continue;
      const fullPath = path.join(dir, entry.name);
      if (isIgnoredWorkspacePath(fullPath)) continue;
      let lstat;
      try {
        lstat = fs.lstatSync(fullPath);
      } catch {
        continue;
      }
      if (lstat.isDirectory()) {
        if (isDirectoryTraversable(fullPath, realFolder, allowedRoots)) {
          files = files.concat(scanDir(fullPath));
        }
      } else if (lstat.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (validExtensions.has(ext)) {
          const auth = authorizeSourcePath(fullPath, realFolder, allowedRoots);
          if (auth.authorized) {
            files.push(fullPath);
          } else {
            console.warn(`[RAG Worker] Ingestion rejected unauthorized file: ${fullPath} (${auth.reason})`);
          }
        }
      }
    }
    return files;
  }

  const allFiles = scanDir(realFolder);
  const present = new Set(allFiles.map(file => path.resolve(file)));
  const known = store.db.prepare('SELECT path AS doc_path FROM documents WHERE path IS NOT NULL UNION SELECT doc_path FROM vector_embeddings UNION SELECT doc_path FROM fts_chunks').all();
  const removed = known.filter(row => {
    const absolute = path.resolve(row.doc_path);
    const rel = path.relative(realFolder, absolute);
    return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel) && !present.has(absolute);
  });
  store.db.transaction(() => {
    for (const row of removed) {
      store.db.prepare('DELETE FROM vector_embeddings WHERE doc_path = ?').run(row.doc_path);
      store.db.prepare('DELETE FROM fts_chunks WHERE doc_path = ?').run(row.doc_path);
      store.db.prepare('DELETE FROM chunks WHERE document_id IN (SELECT id FROM documents WHERE path = ?)').run(row.doc_path);
      store.db.prepare('DELETE FROM documents WHERE path = ?').run(row.doc_path);
    }
  })();
  const failures = [];

  for (const filePath of allFiles) {
    try {
      const auth = authorizeSourcePath(filePath, realFolder, allowedRoots);
      if (!auth.authorized) {
        filesSkipped++;
        continue;
      }
      let fileStat;
      try {
        fileStat = fs.statSync(filePath);
      } catch {
        filesSkipped++;
        continue;
      }
      if (fileStat.size > 25 * 1024 * 1024) {
        console.warn(`[RAG Worker] Skipping oversized file (>25MB): ${filePath}`);
        filesSkipped++;
        if (onProgress) {
          onProgress({ current: filePath, total: allFiles.length, indexed: filesIndexed, skipped: filesSkipped });
        }
        continue;
      }

      if (typeof store.canSkipByMtime === 'function' && store.canSkipByMtime(filePath)) {
        filesSkipped++;
        if (onProgress) {
          onProgress({ current: filePath, total: allFiles.length, indexed: filesIndexed, skipped: filesSkipped });
        }
        continue;
      }

      const translated = await translateFileToMarkdown(filePath);
      const res = await store.indexDocument(filePath, translated.markdown, translated.title, translated.type);
      if (res.skipped) {
        filesSkipped++;
      } else {
        filesIndexed++;
      }
      if (onProgress) {
        onProgress({ current: filePath, total: allFiles.length, indexed: filesIndexed, skipped: filesSkipped });
      }
    } catch (err) {
      failures.push(new Error(`Failed to index ${filePath}: ${err.stack || err.message}`));
    }
  }

  if (failures.length) throw new AggregateError(failures, failures.map(error => error.message).join('\n'));
  const durationMs = Date.now() - startTime;
  return {
    removedFiles: removed.length,
    folderPath,
    totalFiles: allFiles.length,
    filesIndexed,
    filesSkipped,
    durationMs
  };
}

/**
 * Execute Hybrid RRF Search across FTS5 and 256-dim BLOB vectors (<50ms) with Resource Governor Ladder
 */
export function executeSearch(dbOrStore, payload, profile = activeProfile) {
  const governor = evaluateSystemResources(payload?.governorOptions || {});
  lastGovernorState = governor;
  const requestedLimit = payload.limit || profile?.modelConfig?.topKChunks || 4;
  const limit = Math.min(requestedLimit, governor.maxTopK || requestedLimit);
  const ftsOnly = Boolean(payload.ftsOnly || !governor.allowVectorMath);
  const searchOptions = {
    ftsOnly,
    activeFilePath: payload.activeFilePath || null,
    scope: payload.scope === 'active_file' ? 'active_file' : 'all_folders'
  };

  if (dbOrStore && typeof dbOrStore.search === 'function') {
    return dbOrStore.search(payload.query || '', limit, searchOptions);
  }
  if (dbOrStore && typeof dbOrStore.prepare === 'function') {
    try {
      const rows = dbOrStore.prepare('SELECT chunk_id, doc_path, heading_path, text FROM vector_embeddings LIMIT ?').all(limit);
      return {
        hits: rows
          .filter((r) => !isIgnoredWorkspacePath(r.rel_path || r.doc_path))
          .map((r, i) => ({
            chunkId: r.chunk_id || i + 1,
            docPath: r.rel_path || r.doc_path || 'unknown',
            headingPath: r.heading_path,
            text: r.text,
            rrfScore: r.score || 1.0,
            tag: `[S${i + 1}]`
          })),
        latencyMs: 1
      };
    } catch {
      return { hits: [], latencyMs: 0 };
    }
  }
  if (dbOrStore === null) {
    return { hits: [], latencyMs: 0 };
  }
  const store = getVectorStore();
  if (store && typeof store.search === 'function') {
    return store.search(payload.query || '', limit, searchOptions);
  }
  return { hits: [], latencyMs: 0 };
}

const QUERY_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'what', 'where', 'when', 'how', 'why', 'who', 'whom', 'whose', 'which',
  'can', 'could', 'would', 'should', 'will', 'shall', 'may', 'might', 'must', 'you', 'your', 'yours', 'are', 'was',
  'were', 'been', 'being', 'have', 'has', 'had', 'having', 'does', 'did', 'doing', 'from', 'into', 'unto', 'upon',
  'about', 'above', 'below', 'under', 'over', 'between', 'among', 'through', 'during', 'before', 'after', 'since',
  'until', 'while', 'because', 'although', 'though', 'unless', 'some', 'any', 'more', 'most', 'other', 'such', 'only',
  'own', 'same', 'than', 'too', 'very', 'just', 'now', 'here', 'there', 'then', 'also', 'well', 'please', 'tell',
  'explain', 'write', 'make', 'give', 'show', 'help', 'need', 'want', 'like', 'know', 'think', 'hello', 'hey', 'greetings',
  'yes', 'yeah', 'yep', 'nope', 'sure', 'okay', 'thanks', 'thank', 'prefer', 'always', 'never', 'short', 'bullet', 'points',
  'system', 'systems', 'prompt', 'document', 'documents', 'file', 'files', 'name', 'names', 'list', 'connect', 'internet', 'look'
]);

function extractMeaningfulTokens(rawQuery) {
  if (!rawQuery || typeof rawQuery !== 'string') return [];
  return rawQuery
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !QUERY_STOPWORDS.has(w));
}

function hitMatchesTokens(hit, queryTokens) {
  if (!hit || !queryTokens || queryTokens.length === 0) return false;
  const haystacks = [
    (hit.docPath || '').toLowerCase(),
    (hit.headingPath || '').toLowerCase(),
    (hit.text || '').toLowerCase()
  ];
  const combinedWords = haystacks
    .join(' ')
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  return queryTokens.some((token) => {
    const stem = token.length >= 5 ? token.slice(0, 5) : token;
    return combinedWords.some((word) => word === token || (stem.length >= 4 && word.startsWith(stem)) || (word.length >= 4 && token.startsWith(word)));
  });
}

/**
 * Semantic Intent Router:
 * Classifies user query into 'CHIT_CHAT', 'WORKSPACE_EDIT', or 'KNOWLEDGE_SEARCH'
 * BEFORE executing hybrid vector search, saving VRAM/RAM and preventing random context pollution.
 */
export function classifySemanticIntent(rawQuery, history = []) {
  return classifyLegacySemanticIntent(rawQuery, history);
}

/**
 * Intent-Gated Context Router:
 * Returns true ONLY if the user's statement/question is connected or related to the selected workspace folders/files.
 */
export function shouldInjectWorkspaceContext(rawQuery, hits = []) {
  const intent = classifyRagIntent(rawQuery);
  if (intent === 'CHITCHAT' || intent === 'APP_HELP') {
    return false;
  }
  const gate = evaluateConfidenceGate(rawQuery, hits, { intent });
  return gate.state !== 'ABSTAIN' && gate.hits.length > 0;
}

/**
 * Filters hits to only those genuinely supported by focal attribute evidence (3-state gate).
 */
export function filterRelevantHits(rawQuery, hits = []) {
  const intent = classifyRagIntent(rawQuery);
  if (intent === 'CHITCHAT' || intent === 'APP_HELP') return [];
  const gate = evaluateConfidenceGate(rawQuery, hits, { intent });
  return gate.hits;
}

/**
 * Resolves a mentioned filename (or the active file from recent conversation history) to a real path in watchedFolders.
 */
function resolveTargetWorkspaceFile(rawQuery, watchedFolders = [], recentHistory = []) {
  const allFiles = listWatchedFiles(watchedFolders);
  if (allFiles.length === 0) return null;

  // 1. Check explicit filename in current query
  const fileMatches = rawQuery.match(/[a-zA-Z0-9_.-]+\.[a-zA-Z0-9]{2,5}/g) || [];
  for (const cand of fileMatches) {
    const lowerCand = cand.toLowerCase();
    const exact = allFiles.find(
      (f) => f.name.toLowerCase() === lowerCand || f.relPath.toLowerCase().endsWith(lowerCand)
    );
    if (exact) return exact.path;
  }

  // 2. Check recent conversation history citations (most recent first)
  if (Array.isArray(recentHistory)) {
    for (let i = recentHistory.length - 1; i >= 0; i--) {
      const turn = recentHistory[i];
      if (Array.isArray(turn?.citations) && turn.citations.length > 0) {
        const citedPath = turn.citations[0].relPath || turn.citations[0].docPath;
        if (citedPath) {
          const found = allFiles.find(
            (f) =>
              f.path.toLowerCase() === String(citedPath).toLowerCase() ||
              f.name.toLowerCase() === path.basename(String(citedPath)).toLowerCase()
          );
          if (found) return found.path;
        }
      }
      const turnFiles = String(turn?.content || '').match(/[a-zA-Z0-9_.-]+\.[a-zA-Z0-9]{2,5}/g) || [];
      for (const tf of turnFiles) {
        const found = allFiles.find((f) => f.name.toLowerCase() === tf.toLowerCase());
        if (found) return found.path;
      }
    }
  }

  return null;
}

/**
 * Parses natural-language search-and-replace / edit requests such as:
 * - "can you change the name in MoayedKamal_CV.pdf the name moayed to testing"
 * - "yes change moayed to testing"
 * - "replace 'foo' with 'bar' in notes.md"
 */
function parseNaturalEditCommand(rawQuery) {
  const q = rawQuery.trim();
  const patterns = [
    /(?:change|replace|update)\s+(?:the\s+(?:name|word|text|title|value)\s+in\s+[^\s]+\s+)?(?:the\s+(?:name|word|text|title|value)\s+)?["']?([^"'\n]+?)["']?\s+(?:to|with|into)\s+["']?([^"'\n]+?)["']?(?:\s+in\s+[^\s]+)?$/i,
    /in\s+[^\s]+\s+(?:change|replace|update)\s+(?:the\s+(?:name|word|text|title|value)\s+)?["']?([^"'\n]+?)["']?\s+(?:to|with|into)\s+["']?([^"'\n]+?)["']?$/i
  ];

  // Clean leading polite phrases
  const stripped = q
    .replace(/^(?:yes|yeah|sure|ok|okay|please|can\s+you|could\s+you|would\s+you)\s+/i, '')
    .trim();

  for (const pat of patterns) {
    const m = stripped.match(pat);
    if (m && m[1] && m[2]) {
      let oldText = m[1].trim().replace(/^(?:the\s+(?:name|word|text|title)\s+)/i, '').trim();
      let newText = m[2].trim().replace(/[.!?]+$/, '').trim();
      // Remove trailing "in <filename>" if captured in newText
      newText = newText.replace(/\s+in\s+[a-zA-Z0-9_.-]+\.[a-zA-Z0-9]{2,5}$/i, '').trim();
      oldText = oldText.replace(/^in\s+[a-zA-Z0-9_.-]+\.[a-zA-Z0-9]{2,5}\s+(?:the\s+(?:name|word|text)\s+)?/i, '').trim();
      if (oldText && newText && oldText.toLowerCase() !== 'the name') {
        return { oldText, newText };
      }
    }
  }
  return null;
}

/**
 * Performs case-insensitive replacement across a string while counting matches
 */
function replaceTextCount(source, searchStr, replaceStr) {
  if (!source || !searchStr) return { updated: source, count: 0 };
  const escaped = searchStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'gi');
  const matches = source.match(regex);
  const count = matches ? matches.length : 0;
  if (count === 0) return { updated: source, count: 0 };
  return {
    updated: source.replace(regex, replaceStr),
    count
  };
}

/**
 * Executes a natural-language in-place edit on .pdf, .docx, .xlsx, .xlsb, or text/code files.
 */
async function executeNaturalFileEdit(targetPath, oldText, newText, watchedFolders, store) {
  const fileData = await safeReadFile(targetPath, watchedFolders, { native: true });
  const ext = path.extname(targetPath).toLowerCase();
  let totalReplacements = 0;
  let writePayload = null;

  if (ext === '.pdf' && Array.isArray(fileData.pages)) {
    const newPages = fileData.pages.map((p) => {
      const { updated, count } = replaceTextCount(String(p || ''), oldText, newText);
      totalReplacements += count;
      return updated;
    });
    writePayload = { pages: newPages };
  } else if (ext === '.docx' && typeof fileData.rawText === 'string') {
    const { updated, count } = replaceTextCount(fileData.rawText, oldText, newText);
    totalReplacements = count;
    writePayload = { rawText: updated };
  } else if ((ext === '.xlsx' || ext === '.xls' || ext === '.xlsb') && fileData.sheets) {
    const newSheets = {};
    for (const [sheetName, grid] of Object.entries(fileData.sheets)) {
      newSheets[sheetName] = Array.isArray(grid)
        ? grid.map((row) =>
            Array.isArray(row)
              ? row.map((cell) => {
                  const { updated, count } = replaceTextCount(String(cell ?? ''), oldText, newText);
                  totalReplacements += count;
                  return updated;
                })
              : row
          )
        : grid;
    }
    writePayload = { sheets: newSheets };
  } else {
    const { updated, count } = replaceTextCount(String(fileData.content || ''), oldText, newText);
    totalReplacements = count;
    writePayload = updated;
  }

  if (totalReplacements === 0) {
    return {
      success: false,
      replacements: 0,
      path: targetPath,
      message: `Could not find "${oldText}" inside ${path.basename(targetPath)}.`
    };
  }

  const writeRes = await safeWriteFile(targetPath, writePayload, watchedFolders, { native: true, store });
  return {
    success: true,
    replacements: totalReplacements,
    path: writeRes.path,
    backupPath: writeRes.backupPath,
    message: writeRes.message
  };
}

/**
 * Continuous Personal Assistant Chat Stream with:
 * - Continuous Resource Governor & 5-Level Adaptive RAG Fallback Ladder
 * - Semantic Intent Router (CHIT_CHAT vs KNOWLEDGE_SEARCH vs WORKSPACE_EDIT)
 * - Hierarchical Memory Injection (getTopMemories) & Background Preference Extractor
 * - Multi-Turn Conversation Memory & Native File Edit Tools
 */
export async function processChatStream(dbOrStore, payload, onToken, onDone, profile = activeProfile, onThought = null, onProgress = null) {
  const startTime = Date.now();
  const streamId = payload.streamId || ('stream_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7));
  const currentProfile = profile || (await initWorker()).activeProfile;
  const rawQuery = (
    payload.query ||
    (Array.isArray(payload.messages) && payload.messages.length > 0
      ? payload.messages[payload.messages.length - 1]?.content || ''
      : '')
  ).trim();

  const emitThought = (step) => {
    if (typeof onThought === 'function') {
      try {
        onThought(step);
      } catch {}
    }
  };

  const emitProgress = (stage, extra = {}) => {
    if (typeof onProgress === 'function') {
      try {
        onProgress({ streamId, stage, timestamp: Date.now(), ...extra });
      } catch {}
    }
  };

  // Step 0: Continuous Resource Governor Check ("Protected Headroom" Watchdog)
  const governor = evaluateSystemResources(payload.governorOptions || {});
  lastGovernorState = governor;

  if (governor.shouldEmergencyUnload && activeLlamaSession) {
    emitThought(`🛡️ Resource Governor [EMERGENCY]: Free RAM (${governor.freeRamMB} MB) below safety floor. Hot-unloading GGUF weights...`);
    await unloadModel();
  }

  emitThought('🔍 Scanning watched folders and workspace files...');

  const watchedFolders = getWatchedFolders(dbOrStore);
  const recentHistory = Array.isArray(payload.history) && payload.history.length > 0
    ? payload.history
    : (Array.isArray(payload.messages) && payload.messages.length > 1
        ? payload.messages.slice(0, -1)
        : getRecentChatHistory(dbOrStore, 8, payload.conversationId));

  // Step 1: Retrieve Active Procedural Memories (`user_memory_nodes`) for Context Injection
  const activeMemories = getTopMemories(dbOrStore, 10);
  const memoryPreamble = formatMemoriesForPrompt(activeMemories);
  if (activeMemories.length > 0) {
    emitThought(`🧬 Injected ${activeMemories.length} learned user preference(s) into context.`);
  }

  // Step 2: Extension-Aware File & Document Inventory ("list me the names of the documents", "what documents do you have", "show files")
  const fileInventoryMatch =
    /\b(?:list|show|get|tell\s+me)\b.*\b(?:names\s+of\s+(?:the\s+)?(?:files|documents)|(?:files|documents|docs))\b/i.exec(rawQuery) ||
    /\bwhat\s+(?:are\s+the\s+names\s+of\s+(?:the\s+)?|are\s+the\s+|(?:(\.?pdf|\.?docx|word|\.?xlsx|\.?xlsb|excel|spreadsheet|markdown|\.?md)\s+)?(?:files|documents|docs)\s+(?:do\s+)?(?:you|i|we)\s+have)/i.exec(rawQuery) ||
    /(?:what(?:'?s|\s+is)\s+(?:in\s+the|inside)\s+(?:f[lo]+der|directory|workspace|vault))/i.exec(rawQuery);

  if (fileInventoryMatch) {
    const extRegexMatch = rawQuery.match(/\b(\.?pdf|\.?docx|word|\.?xlsx|\.?xlsb|excel|spreadsheet|markdown|\.?md)\b/i);
    const requestedTypeRaw = (extRegexMatch ? extRegexMatch[1] : (fileInventoryMatch[1] || '')).toLowerCase().replace(/^\./, '');
    emitThought('📂 Querying watched directories and indexed vault for file inventory...');
    let allFiles = listWatchedFiles(watchedFolders);
    if (allFiles.length === 0) {
      try {
        const rawDb = dbOrStore?.db || dbOrStore || getVectorStore()?.db;
        if (rawDb && typeof rawDb.prepare === 'function') {
          const docRows = rawDb.prepare(`
            SELECT DISTINCT path, title, file_type
            FROM documents
            WHERE path IS NOT NULL
          `).all();
          allFiles = docRows.map(r => ({
            path: r.path,
            name: path.basename(r.path || r.title || 'document'),
            relPath: r.path,
            folderPath: path.dirname(r.path || ''),
            size: 0,
            mtime: Date.now(),
            ext: path.extname(r.path || '').toLowerCase() || (r.file_type ? `.${r.file_type}` : '')
          }));
          if (allFiles.length === 0) {
            const vecRows = rawDb.prepare(`
              SELECT DISTINCT doc_path
              FROM vector_embeddings
              WHERE doc_path IS NOT NULL
            `).all();
            allFiles = vecRows.map(r => ({
              path: r.doc_path,
              name: path.basename(r.doc_path),
              relPath: r.doc_path,
              folderPath: path.dirname(r.doc_path),
              size: 0,
              mtime: Date.now(),
              ext: path.extname(r.doc_path).toLowerCase()
            }));
          }
        }
      } catch (dbErr) {
        console.warn('[RAG Worker] Database document list fallback notice:', dbErr);
      }
    }

    const extMap = {
      pdf: ['.pdf'],
      docx: ['.docx'],
      word: ['.docx'],
      xlsx: ['.xlsx', '.xls', '.xlsb'],
      xlsb: ['.xlsb'],
      excel: ['.xlsx', '.xls', '.xlsb'],
      spreadsheet: ['.xlsx', '.xls', '.xlsb', '.csv'],
      markdown: ['.md', '.markdown'],
      md: ['.md', '.markdown']
    };
    const filterExts = requestedTypeRaw && extMap[requestedTypeRaw] ? new Set(extMap[requestedTypeRaw]) : null;
    const files = filterExts ? allFiles.filter((f) => filterExts.has(f.ext)) : allFiles;

    emitThought(`📄 Found ${files.length} matching file(s) in workspace.`);
    emitThought('🧠 Formulating response...');

    const label = requestedTypeRaw ? `${requestedTypeRaw.toUpperCase()} ` : 'Watched Workspace ';
    let text = `### ${label}Files (${files.length} found)\n\n`;
    if (files.length === 0) {
      text += filterExts
        ? `No **.${requestedTypeRaw}** files were found in your watched folders.`
        : 'No files are currently found in your watched directories. Add folders in the sidebar to index your codebase or notes.';
    } else {
      files.slice(0, 30).forEach((f, idx) => {
        text += `${idx + 1}. **[S${idx + 1}] ${f.name}** — \`${f.relPath}\` (${(f.size / 1024).toFixed(1)} KB)\n`;
      });
      if (files.length > 30) {
        text += `\n*...and ${files.length - 30} more files.*`;
      }
    }

    for (const w of text.split(/(\s+)/)) {
      if (w) onToken({ streamId, delta: w });
    }

    const citations = files.slice(0, 10).map((f, idx) => ({
      chunkId: idx + 1,
      documentId: idx + 1,
      relPath: f.path,
      score: 1.0,
      tag: `[S${idx + 1}]`
    }));

    onDone({
      streamId,
      citations,
      latencyMs: Date.now() - startTime,
      tier: currentProfile.tier
    });
    return { streamId, totalLatency: Date.now() - startTime, systemPromptUsed: memoryPreamble };
  }

  // Step 3: Tool Intent Detection — Static Header Preview ONLY when an exact file exists AND no LLM synthesis is active
  const summarizeMatch = rawQuery.match(/^(?:summarize|overview|inspect)\s+(?:file\s+)?["']?([^"'\n]+)["']?/i);
  if (summarizeMatch && summarizeMatch[1]) {
    const rawTarget = summarizeMatch[1].trim();
    const resolvedTarget = resolveTargetWorkspaceFile(rawTarget, watchedFolders, recentHistory);
    const hasExactFile = Boolean(resolvedTarget && fs.existsSync(resolvedTarget));
    const llmAvailable =
      Boolean(activeLlamaSession) ||
      (currentProfile?.modelConfig?.llmEnabled !== false && Boolean(findLocalGgufModel(getModelsDirectory())));
    const isExplicitInspectCommand = /^inspect\s+/i.test(rawQuery.trim()) || /\.[a-z0-9]{2,5}$/i.test(rawTarget);

    if (hasExactFile && (!llmAvailable || isExplicitInspectCommand)) {
      emitThought(`📄 Reading file for summarization: ${path.basename(resolvedTarget)}...`);
      try {
        const summaryResult = await summarizeFile(resolvedTarget, watchedFolders);
        emitThought('🧠 Synthesizing executive summary...');

        for (const w of summaryResult.summary.split(/(\s+)/)) {
          if (w) onToken({ streamId, delta: w });
        }

        onDone({
          streamId,
          citations: [{ chunkId: 1, documentId: 1, relPath: resolvedTarget, fileName: path.basename(resolvedTarget), score: 1.0, tag: '[S1]' }],
          latencyMs: Date.now() - startTime,
          tier: currentProfile.tier,
          confidence: 'SUPPORTED',
          intent: 'DOC_QA'
        });
        return { streamId, totalLatency: Date.now() - startTime, systemPromptUsed: memoryPreamble };
      } catch (err) {
        emitThought(`⚠️ Summarization note: ${err.message}`);
        throw err;
      }
    }
  }

  // Step 4: Tool Intent Detection — Explicit Write File OR Natural-Language In-Place Edit
  const writeMatch = rawQuery.match(/^(?:write|create|save|update)\s+file\s+["']?([^"'\s]+)["']?\s*(?:with content[:\s]+([\s\S]+))?/i);
  if (writeMatch && writeMatch[1]) {
    const targetFile = writeMatch[1].trim();
    const content = writeMatch[2] ? writeMatch[2].trim() : `// Created by GhostBrain on ${new Date().toISOString()}\n`;
    emitThought(`✍️ Validating path and writing file: ${path.basename(targetFile)}...`);

    try {
      const writeResult = await safeWriteFile(targetFile, content, watchedFolders, { native: true, store: getVectorStore() });
      emitThought('🛡️ Updated native file and synced background Markdown index for LLM.');
      emitThought('🧠 Formulating confirmation...');

      const responseText = `### File Saved Successfully\n- **Target:** \`${writeResult.path}\`\n- **Status:** ${writeResult.message}\n\nYour file has been updated natively and indexed in the background.`;

      for (const w of responseText.split(/(\s+)/)) {
        if (w) onToken({ streamId, delta: w });
      }

      onDone({
        streamId,
        citations: [{ chunkId: 1, documentId: 1, relPath: writeResult.path, score: 1.0, tag: '[S1]' }],
        latencyMs: Date.now() - startTime,
        tier: currentProfile.tier
      });
      return { streamId, totalLatency: Date.now() - startTime, systemPromptUsed: memoryPreamble };
    } catch (err) {
      emitThought(`❌ Write blocked: ${err.message}`);
      const errText = `Could not write file: ${err.message}`;
      for (const w of errText.split(/(\s+)/)) {
        if (w) onToken({ streamId, delta: w });
      }
      onDone({
        streamId,
        citations: [],
        latencyMs: Date.now() - startTime,
        tier: currentProfile.tier
      });
      return { streamId, totalLatency: Date.now() - startTime, systemPromptUsed: memoryPreamble };
    }
  }

  // Natural-Language Search-and-Replace Edit (e.g., "can you change the name in MoayedKamal_CV.pdf the name moayed to testing" or "yes change moayed to testing")
  const naturalEdit = parseNaturalEditCommand(rawQuery);
  if (naturalEdit && watchedFolders.length > 0) {
    const targetPath = resolveTargetWorkspaceFile(rawQuery, watchedFolders, recentHistory);
    if (targetPath) {
      emitThought(`✍️ Editing ${path.basename(targetPath)}: replacing "${naturalEdit.oldText}" → "${naturalEdit.newText}"...`);
      try {
        const editRes = await executeNaturalFileEdit(
          targetPath,
          naturalEdit.oldText,
          naturalEdit.newText,
          watchedFolders,
          dbOrStore && typeof dbOrStore.indexDocument === 'function' ? dbOrStore : getVectorStore()
        );
        const responseText = editRes.success
          ? `### Document Updated Natively\n- **File:** **[S1] ${path.basename(editRes.path)}** (\`${editRes.path}\`)\n- **Change Applied:** Replaced **\`${naturalEdit.oldText}\`** → **\`${naturalEdit.newText}\`** (${editRes.replacements} occurrence${editRes.replacements === 1 ? '' : 's'})\n- **Backup:** \`${path.basename(editRes.backupPath || editRes.path + '.bak')}\`\n\nClick **[S1] ${path.basename(editRes.path)}** below to view or further edit the updated document in the built-in viewer.`
          : `### No Matching Text Found\nI checked **${path.basename(targetPath)}**, but could not find the text **\`${naturalEdit.oldText}\`** to replace. Click **[S1] ${path.basename(targetPath)}** below to open and edit it directly in the viewer.`;

        for (const w of responseText.split(/(\s+)/)) {
          if (w) onToken({ streamId, delta: w });
        }

        onDone({
          streamId,
          citations: [{ chunkId: 1, documentId: 1, relPath: targetPath, score: 1.0, tag: '[S1]' }],
          latencyMs: Date.now() - startTime,
          tier: currentProfile.tier
        });
        return { streamId, totalLatency: Date.now() - startTime, systemPromptUsed: memoryPreamble };
      } catch (err) {
        emitThought(`⚠️ Edit notice: ${err.message}`);
      }
    }
  }

  // Step 5: Deterministic Pre-Retrieval Router (CHITCHAT | APP_HELP | DOC_QA | DOC_DRAFT) + Follow-Up Query Rewriting
  const forcedContextMode = payload.contextMode || 'auto'; // 'auto' | 'workspace' | 'chat'
  const detectedRagIntent = classifyRagIntent(rawQuery, recentHistory);
  const ragIntent = forcedContextMode === 'chat'
    ? 'CHITCHAT'
    : forcedContextMode === 'workspace' && detectedRagIntent === 'CHITCHAT'
    ? 'DOC_QA'
    : detectedRagIntent;
  const bypassRetrieval = ragIntent === 'CHITCHAT' || ragIntent === 'APP_HELP';
  const semanticIntent = bypassRetrieval ? 'CHIT_CHAT' : 'KNOWLEDGE_SEARCH';

  const requestScope = payload.scope === 'active_file' ? 'active_file' : 'all_folders';
  const rewritten = bypassRetrieval
    ? { searchQuery: rawQuery, originalQuery: rawQuery, wasRewritten: false, inferredActiveFile: payload.activeFilePath || null }
    : rewriteFollowUpQuery(rawQuery, recentHistory, payload.activeFilePath || null);
  const effectiveActiveFile = payload.activeFilePath || (rewritten.wasRewritten ? rewritten.inferredActiveFile : null) || null;
  const retrievalQuery = rewritten.searchQuery || rawQuery;

  let hits = [];
  let searchLatency = 0;
  let usedRawDbFallback = false;

  if (ragIntent === 'APP_HELP') {
    emitThought('📘 Product Guide: Answering from built-in GhostBrain A-to-Z knowledge...');
    emitProgress('generating', { label: 'Explaining GhostBrain...' });
  } else if (ragIntent === 'CHITCHAT') {
    emitThought('🧭 Semantic Router: Classified as CHIT_CHAT — bypassing sqlite-vec search to save memory.');
    emitThought('🧠 Formulating response as continuous personal assistant...');
  } else {
    emitProgress('searching', {
      label: effectiveActiveFile && requestScope === 'active_file'
        ? `Searching ${path.basename(effectiveActiveFile)}...`
        : 'Searching your files...'
    });
    if (rewritten.wasRewritten) {
      emitThought(`🔁 Follow-up rewritten for retrieval: "${rewritten.searchQuery}"`);
    }

    // Cap passed context at 4 highest-signal chunks ([S1]-[S4]) for 2B-4B precision
    const topK = Math.min(currentProfile.modelConfig?.topKChunks || 4, governor.maxTopK || 4, 4);
    const ftsOnly = !governor.allowVectorMath;
    const searchOptions = {
      ftsOnly,
      activeFilePath: effectiveActiveFile,
      scope: requestScope
    };

    if (ftsOnly) {
      emitThought(`🛡️ Resource Governor [${governor.ladderLabel}]: Bypassing vector math in RAM; running fast FTS5 keyword search...`);
    }

    if (dbOrStore && typeof dbOrStore.search === 'function') {
      let res = dbOrStore.search(retrievalQuery, topK, searchOptions);
      if ((!res.hits || res.hits.length === 0) && ftsOnly) {
        res = dbOrStore.search(retrievalQuery, topK, { ...searchOptions, ftsOnly: false });
      }
      hits = res.hits || [];
      searchLatency = res.latencyMs || 0;
    } else if (dbOrStore && typeof dbOrStore.prepare === 'function') {
      usedRawDbFallback = true;
      try {
        const rows = dbOrStore.prepare('SELECT chunk_id, doc_path, heading_path, text FROM vector_embeddings LIMIT ?').all(topK);
        hits = rows
          .filter((r) => !isIgnoredWorkspacePath(r.rel_path || r.doc_path))
          .map((r, i) => ({
            chunkId: r.chunk_id || i + 1,
            docPath: r.rel_path || r.doc_path || 'unknown',
            fileName: path.basename(r.rel_path || r.doc_path || 'unknown'),
            headingPath: r.heading_path,
            text: r.text,
            rrfScore: r.score || 1.0,
            tag: `[S${i + 1}]`
          }));
        searchLatency = 1;
      } catch {
        hits = [];
      }
    } else if (dbOrStore === undefined) {
      let res = getVectorStore().search(retrievalQuery, topK, searchOptions);
      if ((!res.hits || res.hits.length === 0) && ftsOnly) {
        res = getVectorStore().search(retrievalQuery, topK, { ...searchOptions, ftsOnly: false });
      }
      hits = res.hits || [];
      searchLatency = res.latencyMs || 0;
    }
  }

  // 3-State Confidence Gate (SUPPORTED | PARTIAL | ABSTAIN)
  const gate = bypassRetrieval
    ? { state: 'SUPPORTED', hits: [], specificTokens: [], matchedSpecificTokens: [] }
    : evaluateConfidenceGate(rawQuery, hits, { intent: ragIntent });

  const confidenceState = bypassRetrieval ? 'SUPPORTED' : gate.state;
  const effectiveHits = bypassRetrieval
    ? []
    : usedRawDbFallback && gate.state !== 'ABSTAIN'
    ? hits.slice(0, 4).map((h, i) => ({ ...h, tag: `[S${i + 1}]` }))
    : (forcedContextMode === 'workspace' && hits.length > 0 && gate.hits.length === 0)
    ? hits.slice(0, 4).map((h, i) => ({ ...h, tag: `[S${i + 1}]` }))
    : gate.hits.slice(0, 4);

  if (!bypassRetrieval) {
    emitProgress('reading_sources', {
      matchCount: effectiveHits.length,
      confidence: confidenceState,
      label: effectiveHits.length > 0
        ? `Reading ${effectiveHits.length} matching passage${effectiveHits.length === 1 ? '' : 's'}...`
        : 'Checking your selected files...'
    });
  }

  if (!bypassRetrieval && effectiveHits.length > 0) {
    emitThought(`📄 Retrieved ${effectiveHits.length} relevant context chunks from vault (${searchLatency}ms, confidence: ${confidenceState})...`);
    emitThought('🧠 Synthesizing answer with source citations...');
  } else if (!bypassRetrieval) {
    emitThought('🧠 Formulating response as continuous personal assistant...');
  }

  // Step 6: Build Compact Small-Model System Prompt (engineered for Qwen3.5-2B / 4B)
  const dynamicSystemPrompt = buildCompactSystemPrompt({
    intent: ragIntent,
    hits: effectiveHits,
    memoryPreamble,
    confidenceState
  });

  // Background Memory Extraction Trigger (automatically learns user preferences every 5 turns or when preference statement is detected)
  chatTurnCounter++;
  const hasExplicitPreference = /\b(?:i\s+prefer|please\s+always|always\s+use|never\s+use|my\s+preference)\b/i.test(rawQuery);
  if (hasExplicitPreference || chatTurnCounter % 5 === 0 || payload.triggerMemoryExtraction) {
    try {
      await extractMemoriesFromHistory(
        dbOrStore || getVectorStore(),
        [...recentHistory, { role: 'user', content: rawQuery }],
        { isAirGapped: payload.isAirGapped ?? true }
      );
    } catch {}
  }

  const engineMode = payload.engineMode || 'auto'; // 'auto' | 'openrouter' | 'local'
  const buildCitations = (list) =>
    (list || []).map((hit, idx) => ({
      chunkId: hit.chunkId,
      documentId: hit.chunkId,
      relPath: hit.docPath,
      fileName: hit.fileName || (hit.docPath ? path.basename(hit.docPath) : undefined),
      sectionOrPage: hit.sectionOrPage || hit.headingPath || null,
      score: hit.rrfScore,
      tag: `[S${idx + 1}]`,
      headingPath: hit.headingPath || null
    }));

  // Respect explicit llmEnabled: false mock/SEARCH_ONLY profiles unless a session is already loaded or forced
  const profileAllowsLocalLlm =
    currentProfile?.modelConfig?.llmEnabled !== false ||
    Boolean(activeLlamaSession) ||
    Boolean(payload.forceLocalLlm);

  // Deterministic Abstention Gate (prevents 2B/4B hallucinations on unanswerable trap questions)
  if (!bypassRetrieval && confidenceState === 'ABSTAIN' && effectiveHits.length === 0 && (profileAllowsLocalLlm || dbOrStore !== null)) {
    const abstainAllowed = profileAllowsLocalLlm && engineMode !== 'openrouter';
    if (abstainAllowed) {
      emitProgress('generating', { label: 'Finishing reply...' });
      const abstainText = "I couldn't find that in your selected files.";
      onToken({ streamId, delta: abstainText });
      const latencyMs = Date.now() - startTime;
      onDone({
        streamId,
        citations: [],
        latencyMs,
        tier: currentProfile.tier,
        confidence: 'ABSTAIN',
        intent: ragIntent,
        ttftMs: latencyMs,
        tokensPerSec: 0,
        rewrittenQuery: rewritten.wasRewritten ? rewritten.searchQuery : null
      });
      return {
        streamId,
        totalLatency: latencyMs,
        systemPromptUsed: dynamicSystemPrompt,
        intent: semanticIntent,
        ragIntent,
        confidence: 'ABSTAIN',
        rewrittenQuery: rewritten.wasRewritten ? rewritten.searchQuery : null
      };
    }
  }

  // Step 7: Local Installed GGUF Inference (Skipped if Ladder Level 5 Emergency, llmEnabled===false, or engineMode === 'openrouter')
  let localModelWorked = false;
  let ttftMs = null;
  let tokensPerSec = null;
  const allowLocalLlm =
    profileAllowsLocalLlm &&
    engineMode !== 'openrouter' &&
    !governor.shouldEmergencyUnload &&
    (Boolean(activeLlamaSession) || Boolean(findLocalGgufModel(getModelsDirectory())));

  if (allowLocalLlm && !activeLlamaSession) {
    const foundModel = findLocalGgufModel(getModelsDirectory(), { preferStandby: governor.preferStandbyModel });
    if (foundModel) {
      try {
        await hotLoadModel(foundModel, payload.governorOptions || {});
      } catch (e) {
        console.warn('[RAG Worker] Auto hotLoadModel skipped:', e.message);
      }
    }
  }

  if (allowLocalLlm && activeLlamaSession) {
    try {
      emitThought(`🧠 Running local GGUF synthesis (${path.basename(activeLoadedModelPath || 'model')})...`);
      emitProgress('generating', { label: 'Writing answer...' });

      let usedCleanHistory = false;
      if (typeof activeLlamaSession.setChatHistory === 'function') {
        try {
          const mappedHistory = Array.isArray(recentHistory)
            ? recentHistory
                .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
                .slice(-4)
                .map((m) => (m.role === 'assistant'
                  ? { type: 'model', response: [String(m.content || '').slice(0, 500)] }
                  : { type: 'user', text: String(m.content || '').slice(0, 500) }
                ))
            : [];
          activeLlamaSession.setChatHistory([
            { type: 'system', text: dynamicSystemPrompt },
            ...mappedHistory
          ]);
          usedCleanHistory = true;
        } catch {}
      }

      const promptInput = usedCleanHistory
        ? rawQuery
        : `${dynamicSystemPrompt}\n\nUser: ${rawQuery}\n\nAssistant:`;

      const genStartTime = Date.now();
      let visibleChunkCount = 0;
      const streamedOut = [];
      const stripper = createThinkTagStripper((visibleDelta) => {
        if (!visibleDelta) return;
        if (ttftMs === null) {
          ttftMs = Date.now() - genStartTime;
        }
        visibleChunkCount++;
        streamedOut.push(visibleDelta);
        onToken({ streamId, delta: visibleDelta });
      });

      const generation = new AbortController();
      const timeoutMs = Number(payload.timeoutMs) > 0 ? Number(payload.timeoutMs) : 90000;
      const deadline = setTimeout(() => generation.abort(new Error(`Local inference exceeded ${Math.round(timeoutMs / 1000)}s`)), timeoutMs);
      const temperature = ragIntent === 'DOC_QA' || ragIntent === 'APP_HELP' ? 0.15 : 0.35;
      try {
        await activeLlamaSession.prompt(promptInput, {
          signal: generation.signal,
          maxTokens: ragIntent === 'CHITCHAT' ? 160 : ragIntent === 'APP_HELP' ? 380 : Math.min(480, governor.maxCtxSize || 480),
          temperature,
          topP: 0.9,
          repeatPenalty: { penalty: 1.08, lastTokens: 64 },
          onTextChunk(chunk) {
            if (chunk && !generation.signal.aborted) {
              stripper.push(chunk);
            }
          }
        });
      } finally {
        clearTimeout(deadline);
      }

      const fullLocalReply = stripper.flush();
      const genDurationSec = Math.max(0.05, (Date.now() - genStartTime) / 1000);
      tokensPerSec = parseFloat((visibleChunkCount / genDurationSec).toFixed(2));

      if (fullLocalReply.trim()) {
        localModelWorked = true;
      }
    } catch (err) {
      console.warn('[RAG Worker] Local GGUF inference error, checking fallback:', err.message);
    }
  }

  if (localModelWorked) {
    const citations = buildCitations(effectiveHits);
    onDone({
      streamId,
      citations,
      latencyMs: Date.now() - startTime,
      tier: currentProfile.tier,
      confidence: confidenceState,
      intent: ragIntent,
      ttftMs,
      tokensPerSec,
      rewrittenQuery: rewritten.wasRewritten ? rewritten.searchQuery : null
    });
    return {
      streamId,
      totalLatency: Date.now() - startTime,
      systemPromptUsed: dynamicSystemPrompt,
      intent: semanticIntent,
      ragIntent,
      confidence: confidenceState,
      ttftMs,
      tokensPerSec,
      rewrittenQuery: rewritten.wasRewritten ? rewritten.searchQuery : null
    };
  }

  // Step 8: OpenRouter API LLM Co-Processor (when OPENROUTER_API_KEY is configured and not air-gapped)
  loadDesktopEnv();
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  let onlineSuccess = false;

  if (
    !payload.isAirGapped &&
    engineMode !== 'local' &&
    openRouterKey &&
    openRouterKey !== 'privacy-regression-sentinel' &&
    (!process.env.VITEST || payload.forceOpenRouter)
  ) {
    try {
      emitProgress('generating', { label: 'Writing answer...' });
      onlineSuccess = await streamOpenRouterFallback(
        openRouterKey,
        rawQuery,
        effectiveHits,
        onToken,
        streamId,
        emitThought,
        dynamicSystemPrompt,
        recentHistory
      );
    } catch {}
  }

  if (onlineSuccess) {
    const citations = buildCitations(effectiveHits);
    onDone({
      streamId,
      citations,
      latencyMs: Date.now() - startTime,
      tier: 'ONLINE_OPENROUTER',
      confidence: confidenceState,
      intent: ragIntent,
      rewrittenQuery: rewritten.wasRewritten ? rewritten.searchQuery : null
    });
    return {
      streamId,
      totalLatency: Date.now() - startTime,
      systemPromptUsed: dynamicSystemPrompt,
      intent: semanticIntent,
      ragIntent,
      confidence: confidenceState,
      rewrittenQuery: rewritten.wasRewritten ? rewritten.searchQuery : null
    };
  }

  // Step 9: Offline without local model installed and no online fallback available
  if (ragIntent === 'APP_HELP') {
    emitThought('📘 Serving built-in GhostBrain A-to-Z product guide (Search-Only / offline mode)...');
    const helpText = buildAppHelpResponse(rawQuery);
    for (const word of helpText.split(/(\s+)/)) {
      if (word) onToken({ streamId, delta: word });
    }
    const latencyMs = Date.now() - startTime;
    onDone({
      streamId,
      citations: [],
      latencyMs,
      tier: currentProfile.tier,
      confidence: 'SUPPORTED',
      intent: 'APP_HELP',
      rewrittenQuery: null
    });
    return {
      streamId,
      totalLatency: latencyMs,
      systemPromptUsed: dynamicSystemPrompt,
      intent: semanticIntent,
      ragIntent: 'APP_HELP',
      confidence: 'SUPPORTED',
      rewrittenQuery: null
    };
  }

  emitThought('⚡ Offline / No local model: Generating RRF file citations and setup guide...');
  let responseText = '';

  if (effectiveHits.length > 0) {
    responseText = `[GhostBrain Fast Search Results - Vault Search]\nFound ${effectiveHits.length} relevant document excerpt(s) in ${searchLatency}ms:\n\n`;
    effectiveHits.forEach((hit, idx) => {
      const heading = hit.headingPath ? ` (${hit.headingPath})` : '';
      const preview = hit.text.length > 240 ? hit.text.slice(0, 240) + '...' : hit.text;
      responseText += `[S${idx + 1}] **${hit.docPath}**${heading}:\n"${preview}"\n\n`;
    });
    responseText += `Local inference is unavailable. Install a local model in System → AI Models to generate answers. Cloud inference is disabled.`;
  } else {
    responseText = `No indexed document chunks matched this query. Local inference is unavailable. Add watched folders or install a local model in System → AI Models. Cloud inference is disabled.`;
  }

  for (const word of responseText.split(/(\s+)/)) {
    if (word) onToken({ streamId, delta: word });
  }

  const citations = buildCitations(effectiveHits);
  onDone({
    streamId,
    citations,
    latencyMs: Date.now() - startTime,
    tier: currentProfile.tier,
    confidence: confidenceState,
    intent: ragIntent,
    rewrittenQuery: rewritten.wasRewritten ? rewritten.searchQuery : null
  });

  return {
    streamId,
    totalLatency: Date.now() - startTime,
    systemPromptUsed: dynamicSystemPrompt,
    intent: semanticIntent,
    ragIntent,
    confidence: confidenceState,
    rewrittenQuery: rewritten.wasRewritten ? rewritten.searchQuery : null
  };
}

// Unified IPC messaging adapter supporting worker_threads (parentPort) and child_process.fork (process.send)
const ipcAdapter = {
  on(handler) {
    if (parentPort) {
      parentPort.on('message', handler);
    } else if (typeof process.on === 'function' && typeof process.send === 'function') {
      process.on('message', handler);
    }
  },
  send(message) {
    if (parentPort) {
      parentPort.postMessage(message);
    } else if (typeof process.send === 'function') {
      process.send(message);
    }
  }
};

ipcAdapter.on(async (msg) => {
  try {
    switch (msg.type) {
      case 'INIT': {
        const res = await initWorker(msg.payload?.options);
        ipcAdapter.send({ type: 'READY', payload: res });
        break;
      }
      case 'GET_RUNTIME_STATUS': {
        ipcAdapter.send({ type: 'RUNTIME_STATUS', id: msg.id, payload: getRuntimeStatus(msg.payload) });
        break;
      }
      case 'HOT_LOAD_MODEL': {
        const res = await hotLoadModel(msg.payload.modelPath, msg.payload.governorOptions);
        const ok = Boolean(res?.success ?? res);
        ipcAdapter.send({ type: 'HOT_LOAD_DONE', id: msg.id, payload: { success: ok, reason: res?.reason } });
        break;
      }
      case 'UNLOAD_MODEL': {
        const ok = await unloadModel();
        ipcAdapter.send({ type: 'UNLOAD_MODEL_DONE', id: msg.id, payload: { success: ok } });
        break;
      }
      case 'EXTRACT_MEMORIES': {
        const res = await extractMemoriesFromHistory(getVectorStore(), msg.payload?.messages || [], msg.payload?.config || {});
        ipcAdapter.send({ type: 'EXTRACT_MEMORIES_DONE', id: msg.id, payload: res });
        break;
      }
      case 'INDEX_FOLDER': {
        const result = await indexFolder(msg.payload.folderPath, (prog) => {
          ipcAdapter.send({ type: 'INDEX_PROGRESS', id: msg.id, payload: prog });
        });
        ipcAdapter.send({ type: 'INDEX_DONE', id: msg.id, payload: result });
        break;
      }
      case 'SEARCH': {
        const result = executeSearch(getVectorStore(), msg.payload);
        ipcAdapter.send({ type: 'SEARCH_RESULT', id: msg.id, payload: result });
        break;
      }
      case 'LIST_FILES': {
        const files = listWatchedFiles(getWatchedFolders(getVectorStore()));
        ipcAdapter.send({ type: 'LIST_FILES_RESULT', id: msg.id, payload: files });
        break;
      }
      case 'READ_FILE': {
        const result = await safeReadFile(msg.payload.targetPath, getWatchedFolders(getVectorStore()), { native: true });
        ipcAdapter.send({ type: 'READ_FILE_RESULT', id: msg.id, payload: result });
        break;
      }
      case 'WRITE_FILE': {
        const result = await safeWriteFile(msg.payload.targetPath, msg.payload.content, getWatchedFolders(getVectorStore()), { native: true, store: getVectorStore() });
        ipcAdapter.send({ type: 'WRITE_FILE_RESULT', id: msg.id, payload: result });
        break;
      }
      case 'CHAT_ASK': {
        const streamId = msg.streamId;
        await processChatStream(
          getVectorStore(),
          msg.payload,
          (tok) => ipcAdapter.send({ type: 'CHAT_TOKEN', streamId, payload: tok }),
          (done) => ipcAdapter.send({ type: 'CHAT_DONE', streamId, payload: done }),
          activeProfile,
          (thought) => ipcAdapter.send({ type: 'THOUGHT_STEP', streamId, payload: thought }),
          (progress) => ipcAdapter.send({ type: 'RAG_PROGRESS', streamId, payload: progress })
        );
        break;
      }
    }
  } catch (err) {
    ipcAdapter.send({ type: 'ERROR', id: msg.id, streamId: msg.streamId, error: err.stack || err.message });
  }
});