# GhostBrain v0.1.2 Bug Fix & Remediation Plan

> **Plan ID:** `PLAN-bugfix-v0.1.2`  
> **Status:** APPROVED FOR AUTHORING · ZERO APPLICATION CODE MUTATIONS  
> **Target Release:** v0.1.2  
> **Master Standard:** `elephant-goldfish-model` (EGM) Zero-Context Goldfish Adversarial Verification  
> **Target Codebase:** `d:\My Projects\GhostBrain`  
> **Branch:** `codex/windows-updater-startup`  
> **Author:** teamwork_worker_m4_1  
> **Date:** 2026-11-09T22:38:00Z  

---

## 1. Executive Summary & Verification Methodology

This document defines the comprehensive, line-by-line remediation engineering plan for the **6 core defect categories** and **11 release blockers** identified in `PHASE_3_QA_REPORT.md`.

In strict compliance with the **Master Fact-Checking Skill (`master-fact-checking` / `google/elephant-goldfish-model`)**, this plan adheres to:
1. **Zero-Context Goldfish Skepticism:** All assertions, bug descriptions, and proposed fixes are grounded exclusively in empirical examination of live files and line numbers. No reliance on legacy documentation assertions or optimistic mocks.
2. **Tri-State Classification (`VERIFIED` / `UNVERIFIED` / `WRONG`):** Every defect is cataloged with its exact empirical proof and classified accordingly.
3. **Strict Phasing Freeze:** No application code in `apps/` or `packages/` is altered during the authoring of this plan. All fixes are defined as architectural diffs and verification tests to be executed in Phase 6.

---

## 2. Remediation Order & Dependency Graph

Remediation must execute in strict dependency sequence to avoid secondary regressions:

```text
┌────────────────────────────────────────────────────────────────────────┐
│ Stage 1: Core IPC, Type Safety & Desktop UI Foundation                 │
│  - Task 1.1: Fix Folder Upload Parameter Signature (App.tsx / KM.tsx)  │
│  - Task 1.2: Synchronize Settings Tab Union (App.tsx / SettingsModal)  │
│  - Task 1.3: SafeStorage Mocking in Vitest (relay-client.ts)           │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ Stage 2: Licensing Engine & Test Harness Accessibility                 │
│  - Task 2.1: Implement GHOSTBRAIN_DEV_LICENSE & Override in licensing  │
│  - Task 2.2: Fix Dodo Checkout Fallback & Offline Reachability Guard   │
│  - Task 2.3: Graceful 1-Folder Limit UI Handling & Upgrade Banner      │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ Stage 3: Worker Isolation, Memory Floor & Life-Cycle Mutex             │
│  - Task 3.1: WorkerManager Init Concurrency Mutex (Single Isolate)     │
│  - Task 3.2: 2,048 MB OS Memory Reserve Floor in ResourceGovernor      │
│  - Task 3.3: Async File Unlock & Idempotent Model Deletion             │
│  - Task 3.4: Resumable Model Downloader Checksum Stage & Full-Chain    │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ Stage 4: RAG Worker Context Integrity & Intent Routing                 │
│  - Task 4.1: Cross-Conversation History Filter (WHERE conversation_id) │
│  - Task 4.2: Greeting Prefix Routing Separation (Intent Extraction)    │
│  - Task 4.3: Full Chunk Context Retention (Eliminate slice(0, 500))    │
│  - Task 4.4: Unanswerable Query Abstention Guard in Prompt Template    │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ Stage 5: Clean Profile & Data Reset Engineering                        │
│  - Task 5.1: IPC Handler `system:reset-data` & Database Re-init        │
│  - Task 5.2: Settings UI "Factory Reset" Action with Confirmation      │
│  - Task 5.3: Automated Test Clean Profile Runner (`--clean-profile`)   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Deep-Dive Remediation Specifications

```
================================================================================
CATEGORY 1: FOLDER UPLOAD "KNOWLEDGE ACTION UNAVAILABLE" CRASH & 1-FOLDER CAP
================================================================================
```

### 1.1 Empirical Observation & Reproduction Steps
1. Launch GhostBrain Desktop (`pnpm --filter @ghostbrain/desktop dev`).
2. Navigate to **Knowledge** tab.
3. Click the primary button **"Add folder"** (or click **"Add your first folder"** in empty state).
4. **Immediate Crash / Error State:** UI displays an alert banner:
   > *"Knowledge action unavailable: Cannot read properties of undefined (reading 'path')"*
5. Drag-and-drop a folder into the drop zone:
   > *"Drag and drop is unavailable in this build. Use Add folder to choose a source securely."*
6. Connect 1 folder on `FREE_STARTER` plan. Click "Add folder" again:
   > *"Knowledge action unavailable: Free Starter tier is limited to 1 watched folder. Please upgrade your license to add more."* (uncaught raw error string without upgrade path).

### 1.2 Root Cause Analysis & Empirical Evidence
- **Fact-Check State:** `VERIFIED` defect.
- **Evidence 1 (Caller Signature Mismatch):**  
  `apps/desktop/src/renderer/src/components/KnowledgeManagement.tsx:78`:
  ```tsx
  <Button disabled={!!busy||!window.ghostbrain} onClick={()=>void perform('add',()=>onAddDirectory())}>
  ```
  `KnowledgeManagement.tsx:83`:
  ```tsx
  <Button disabled={!!busy||!window.ghostbrain} onClick={()=>void perform('add',()=>onAddDirectory())}>
  ```
  Both invoke `onAddDirectory()` with **zero arguments**.
- **Evidence 2 (Callee Property Access on Undefined):**  
  `apps/desktop/src/renderer/src/App.tsx:286-290`:
  ```tsx
  const handleAddDirectory = async (newDir: Omit<WatchedDirectory, 'id'>) => {
    if (!window.ghostbrain?.addFolder) throw new Error('Desktop engine connection unavailable. Restart GhostBrain.');
    if (window.ghostbrain?.addFolder) {
      try {
        const added = await window.ghostbrain.addFolder(newDir.path);
  ```
  `newDir` is `undefined`. Accessing `newDir.path` throws `TypeError: Cannot read properties of undefined (reading 'path')`.
- **Evidence 3 (Cancellation Throws Unhandled Failure):**  
  `App.tsx:301`:
  ```tsx
  throw new Error('The directory was not registered by the engine.');
  ```
  If the user opens the native dialog and clicks "Cancel", `ipc.ts:236` returns `null`. `App.tsx` treats `null` as an engine error instead of a graceful user cancellation.
- **Evidence 4 (Drag-and-Drop Hardcoded Rejection):**  
  `KnowledgeManagement.tsx:77`:
  ```tsx
  onDrop={e=>{e.preventDefault();setError('Drag and drop is unavailable in this build. Use Add folder to choose a source securely.')}}
  ```
  Electron supports file path extraction via `e.dataTransfer.files[0]?.path`.

### 1.3 Affected Files
- `apps/desktop/src/renderer/src/components/KnowledgeManagement.tsx`
- `apps/desktop/src/renderer/src/App.tsx`
- `apps/desktop/src/main/ipc.ts`

### 1.4 Proposed Fix
1. **Update `App.tsx:286`:**
   Change `handleAddDirectory` signature to accept optional `newDir?: Partial<WatchedDirectory>`.
   ```tsx
   const handleAddDirectory = async (newDir?: Partial<WatchedDirectory>) => {
     if (!window.ghostbrain?.addFolder) {
       throw new Error('Desktop engine connection unavailable. Restart GhostBrain.');
     }
     try {
       const added = await window.ghostbrain.addFolder(newDir?.path);
       if (added) {
         await reloadFolders();
         showToast(`Started watching ${added.absPath}`);
       }
       // If added is null (user canceled native dialog), exit cleanly without error
     } catch (err: any) {
       if (err?.message?.includes('Free Starter tier is limited to 1 watched folder')) {
         setSettingsTab('license');
         setIsSettingsOpen(true);
       }
       throw err;
     }
   };
   ```
2. **Wire Native Drag-and-Drop in `KnowledgeManagement.tsx:77`:**
   Extract native `path` from `e.dataTransfer.files` when available, falling back gracefully:
   ```tsx
   onDrop={e => {
     e.preventDefault();
     const droppedPath = (e.dataTransfer.files?.[0] as any)?.path;
     if (droppedPath) {
       void perform('add', () => onAddDirectory({ path: droppedPath }));
     } else {
       setError('Folder path could not be resolved from drop. Use Add folder to select.');
     }
   }}
   ```

### 1.5 Verification Test Proof
- **Automated Test:** Run `pnpm --filter @ghostbrain/desktop test apps/desktop/src/renderer/src/App.test.tsx` (or synthetic IPC test).
- **Manual Verification Protocol:**
  1. Open Knowledge tab -> Click "Add folder" -> Native OS folder picker appears.
  2. Click "Cancel" -> No error alert appears in UI.
  3. Click "Add folder" -> Select `test-docs/` -> Folder is registered; toast says "Started watching test-docs".
  4. Drag a folder onto Knowledge view -> Folder is registered.
  5. Attempt to add a 2nd folder on `FREE_STARTER` -> Triggers upgrade modal navigation, displays upgrade prompt.
- **Risk:** Low. Confined to UI/renderer event handling.
- **Effort:** 2 hours.

---

```
================================================================================
CATEGORY 2: UPGRADE CHECKOUT DEAD LINK (HTTP 404) & OFFLINE ERROR FALLBACK
================================================================================
```

### 2.1 Empirical Observation & Reproduction Steps
1. Open GhostBrain Desktop -> Settings -> **License & Plan** tab.
2. Click the primary button **"Upgrade"**.
3. Default browser opens: `https://checkout.dodopayments.com/buy/ghostbrain-pro`.
4. Browser redirects via HTTP 307 to `https://checkout.dodopayments.com/error/not-found` -> HTTP 404.
5. If the user is offline (e.g., air-gapped or disconnected Wi-Fi), `window.open` fails silently or leaves the user stranded.

### 2.2 Root Cause Analysis & Empirical Evidence
- **Fact-Check State:** `VERIFIED` defect.
- **Evidence 1 (Hardcoded 404 URL in Backend):**  
  `apps/desktop/src/main/licensing.ts:30-31`:
  ```typescript
  export const DODO_CHECKOUT_URL =
    process.env.GHOSTBRAIN_DODO_CHECKOUT_URL || 'https://checkout.dodopayments.com/buy/ghostbrain-pro';
  ```
  Verified via `curl.exe -IL "https://checkout.dodopayments.com/buy/ghostbrain-pro"`:
  `HTTP/2 307 -> location: /error/not-found -> HTTP/2 404 Not Found`.
- **Evidence 2 (Hardcoded 404 URL in Renderer):**  
  `apps/desktop/src/renderer/src/components/SettingsModal.tsx:17`:
  ```typescript
  const DEFAULT_DODO_CHECKOUT_URL='https://checkout.dodopayments.com/buy/ghostbrain-pro';
  ```
- **Evidence 3 (Unchecked Browser Launch):**  
  `SettingsModal.tsx:74`:
  ```tsx
  <Button onClick={()=>window.open(checkoutUrl,'_blank','noopener,noreferrer')}>Upgrade</Button>
  ```
  Zero offline check, zero reachability fallback.

### 2.3 Affected Files
- `apps/desktop/src/main/licensing.ts`
- `apps/desktop/src/renderer/src/components/SettingsModal.tsx`
- `apps/desktop/src/renderer/src/components/Onboarding.tsx`
- `apps/web/src/components/landing/siteData.ts`

### 2.4 Proposed Fix
1. **Canonical URL Update:**
   Update the default checkout URL to point to the active GhostBrain Pricing Portal (`https://ghostbrain.kamalmoayed.workers.dev/pricing` or valid Dodo product slug `https://checkout.dodopayments.com/buy/p_ghostbrain_personal`), while preserving `process.env.GHOSTBRAIN_DODO_CHECKOUT_URL` override for staging/test.
2. **Graceful Offline & Error Handling in `SettingsModal.tsx`:**
   ```tsx
   const handleUpgradeClick = async () => {
     if (!navigator.onLine) {
       setError('You appear to be offline. Please connect to the internet to purchase or renew a license.');
       return;
     }
     try {
       const targetUrl = checkoutUrl;
       const win = window.open(targetUrl, '_blank', 'noopener,noreferrer');
       if (!win) {
         setError('Popup blocker prevented opening checkout. Please visit: ' + targetUrl);
       }
     } catch (err: any) {
       setError('Unable to open browser checkout. Visit ghostbrain.app/pricing');
     }
   };
   ```
3. Add a "Copy checkout link" secondary action for users in restricted browser environments.

### 2.5 Verification Test Proof
- **Automated Test:** Run `curl.exe -s -o /dev/null -w "%{http_code}"` against configured checkout destination; must return HTTP 200 (not 404).
- **Manual Verification Protocol:**
  1. Click "Upgrade" while connected -> Browser opens live pricing/checkout page.
  2. Disconnect Wi-Fi -> Click "Upgrade" -> Error banner renders: "You appear to be offline...".
- **Risk:** Very low.
- **Effort:** 1.5 hours.

---

```
================================================================================
CATEGORY 3: MODEL INSTALL PROGRESS GLITCH, SPINLOCK FREEZE & ACTIVATION CHAIN
================================================================================
```

### 3.1 Empirical Observation & Reproduction Steps
1. In Settings -> **AI & Performance**, click **"Install model"** on Qwen 0.5B.
2. Download progress increments smoothly to 99%, then freezes completely for 10–25 seconds.
3. Progress bar vanishes abruptly (`setProgress(null)`).
4. Local model status remains "Not ready" or throws an error banner:
   > *"Model downloaded, but local inference failed to load."*
5. Deleting a model triggers a 400ms UI freeze, and rapidly clicking "Remove model" twice shows a false-positive failure banner:
   > *"Operation failed"*.

### 3.2 Root Cause Analysis & Empirical Evidence
- **Fact-Check State:** `VERIFIED` defect.
- **Evidence 1 (Hard-Capped 99% & Opaque Checksumming):**  
  `apps/desktop/src/main/workers/model-installer.js:337`:
  ```javascript
  const percent = Math.min(99, Math.floor((downloadedBytes / Math.max(1, totalBytes)) * 100));
  ```
  `model-installer.js:368-375`:
  ```javascript
  const hash = crypto.createHash('sha256');
  await new Promise((resolve, reject) => {
    const stream = fs.createReadStream(partPath);
    stream.on('data', (chunk) => hash.update(chunk));
    ...
  ```
  During the entire multi-gigabyte SHA-256 verification read, zero progress events are emitted. The user sees a stuck 99% bar with no status message.
- **Evidence 2 (Synchronous CPU Spinlock on Windows File Lock):**  
  `model-installer.js:467-469`:
  ```javascript
  const end = Date.now() + 80;
  while (Date.now() < end) { /* wait for Windows OS handle release */ }
  ```
  Across 5 retry attempts, this executes a **synchronous CPU busy-wait spinloop** blocking the Node.js event loop for 400ms!
- **Evidence 3 (Instant Progress Dismissal):**  
  `ModelSetupPanel.tsx:29`:
  ```tsx
  finally { setBusy(''); setProgress(null); }
  ```
  The progress bar is wiped immediately before the UI receives the activation telemetry event.
- **Evidence 4 (Double-Delete Idempotence Defect):**  
  `model-installer.js:497`:
  ```javascript
  return { success: fileExisted, modelName: resolvedFilename, freedBytes };
  ```
  If the file was already deleted, `fileExisted` is `false`, causing the UI to report a failure.

### 3.3 Affected Files
- `apps/desktop/src/main/workers/model-installer.js`
- `apps/desktop/src/main/ipc.ts`
- `apps/desktop/src/renderer/src/components/ModelSetupPanel.tsx`

### 3.4 Proposed Fix
1. **Eliminate Spinlock via Asynchronous Sleep:**
   In `model-installer.js:456-472`, replace synchronous `while (Date.now() < end)` with `await new Promise(r => setTimeout(r, 80))`.
2. **Explicit Verification & Registration Progress Stages:**
   Emit explicit status events:
   - During download: `{ status: 'downloading', percent, speedMBps }`
   - During checksum: `{ status: 'verifying', percent: 99, stage: 'Verifying SHA-256 integrity...' }`
   - During activation: `{ status: 'activating', percent: 100, stage: 'Loading weights into RAM...' }`
3. **Idempotent Deletion:**
   In `deleteModel()`:
   ```javascript
   if (!fs.existsSync(targetPath) && !fs.existsSync(partPath)) {
     return { success: true, modelName: resolvedFilename, freedBytes: 0, alreadyRemoved: true };
   }
   ```
4. **End-to-End Activation Handshake:**
   In `ipc.ts:791-827`, ensure that after `hotLoadModel()` succeeds, `mainWindow.webContents.send('system:telemetry', updatedTelemetry)` is immediately dispatched so `ModelSetupPanel` updates without manual refresh.

### 3.5 Verification Test Proof
- **Automated Test:** Run `tests/model-installer.test.mjs` verifying non-blocking async deletion and checksum stage event emission.
- **Manual Verification Protocol:**
  1. Download Qwen 0.5B -> Verify progress updates from 0% -> 99% -> "Verifying SHA-256" -> "Active in Memory".
  2. Verify no event-loop freezes during download or deletion.
  3. Double-click "Remove model" -> Both calls resolve cleanly with no error alerts.
- **Risk:** Medium. Involves child process communication and file system I/O.
- **Effort:** 3.5 hours.

---

```
================================================================================
CATEGORY 4: FREE STARTER PLAN TEST ACCESS & DEV/TEST LICENSE OVERRIDE
================================================================================
```

### 4.1 Empirical Observation & Reproduction Steps
1. Launch GhostBrain Desktop in a development environment.
2. The app initializes into `FREE_STARTER` tier (1 watched folder limit).
3. Developers and CI test suites cannot test multi-folder indexing, LAN host mode, or Cloud+ relay features without purchasing and activating a real license key through external payment providers.

### 4.2 Root Cause Analysis & Empirical Evidence
- **Fact-Check State:** `VERIFIED` deficiency.
- **Evidence 1 (Missing Dev Override in Engine):**  
  `apps/desktop/src/main/licensing.ts:265-293`:
  `getActiveLicenseStatus()` only checks SQLite `schema_meta` for stored tokens. It contains zero logic checking for `GHOSTBRAIN_DEV_LICENSE` or `GHOSTBRAIN_LICENSE_OVERRIDE`.
- **Evidence 2 (Missing Spec Documentation):**  
  `docs/02-LICENSING-AND-BILLING.md` lacked documented procedures for test key generation and local overrides (now added in Section 10).

### 4.3 Affected Files
- `apps/desktop/src/main/licensing.ts`
- `docs/02-LICENSING-AND-BILLING.md` (Updated in Task 2)
- `scripts/generate-dev-license.mjs` (New developer utility)

### 4.4 Proposed Fix
1. **Implement Dev Override in `licensing.ts:getActiveLicenseStatus`:**
   ```typescript
   export function getActiveLicenseStatus(db: DatabaseInstance = getDatabase()): ExtendedLicenseStatus {
     // Security Guard: Dev override strictly forbidden in packaged production builds
     let isPackaged = false;
     try {
       const electron = require('electron');
       isPackaged = electron?.app?.isPackaged ?? false;
     } catch {}

     if (!isPackaged && (process.env.GHOSTBRAIN_DEV_LICENSE === '1' || process.env.GHOSTBRAIN_LICENSE_OVERRIDE)) {
       const overrideTier = (process.env.GHOSTBRAIN_LICENSE_OVERRIDE || 'PERSONAL') as EntitlementTier;
       return {
         tier: overrideTier === 'CLOUD_PLUS' ? 'CLOUD+' : overrideTier,
         effectiveTier: overrideTier,
         status: 'active',
         email: 'developer-override@ghostbrain.internal',
         validUntil: Date.now() + 365 * 86400 * 1000,
         updatesUntil: Date.now() + 365 * 86400 * 1000,
         folderLimit: null,
         checkoutUrl: DODO_CHECKOUT_URL
       };
     }

     const storedToken = loadStoredLicenseToken(db);
     ...
   ```
2. **Add Node CLI Script `scripts/generate-dev-license.mjs`:**
   Provides an off-the-shelf tool for generating valid `GB1.<payload>.<sig>` tokens signed with ephemeral or dev Ed25519 keys for test suites.

### 4.5 Verification Test Proof
- **Automated Test:** Unit test in `apps/desktop/src/main/licensing.test.ts` verifying that `GHOSTBRAIN_DEV_LICENSE=1` returns `tier: 'PERSONAL'` and `folderLimit: null` when `isPackaged === false`, but defaults to `FREE_STARTER` when `isPackaged === true`.
- **Manual Verification:** Start app with `GHOSTBRAIN_DEV_LICENSE=1 pnpm --filter @ghostbrain/desktop dev` -> Check Settings -> Plan shows "PERSONAL (Unlimited watched folders)".
- **Risk:** Zero security risk due to strict `isPackaged` runtime guard.
- **Effort:** 1.5 hours.

---

```
================================================================================
CATEGORY 5: FRESH-INSTALL BEHAVIOR, RESIDUE PURGE & APP DATA RESET PATH
================================================================================
```

### 5.1 Empirical Observation & Reproduction Steps
1. Install GhostBrain via Windows NSIS installer or run `pnpm dev`.
2. Index files and have conversations.
3. Uninstall the app or start a new testing cycle.
4. Re-install or launch again:
   - All old conversations, watched folders, and partial downloads remain active.
   - The app fails to present the "First-Run Experience" because existing database files in `%APPDATA%\GhostBrain` or root `brain.sqlite` are silently reopened.
5. There is no button or command anywhere in the application to perform a factory reset.

### 5.2 Root Cause Analysis & Empirical Evidence
- **Fact-Check State:** `VERIFIED` deficiency.
- **Evidence 1 (Residual SQLite Database):**  
  `apps/desktop/src/main/db/index.ts:30-38` automatically points to `%APPDATA%\GhostBrain\data\brain.sqlite` or `./brain.sqlite`.
- **Evidence 2 (Zero Reset IPC Handlers):**  
  Static analysis of `apps/desktop/src/main/ipc.ts` confirms no handlers exist for database purge, folder reset, or factory reset.
- **Evidence 3 (NSIS Uninstaller Leaves User Data):**  
  Standard `electron-builder` NSIS scripts do not purge `%APPDATA%\GhostBrain` by default to avoid accidental data loss.

### 5.3 Affected Files
- `apps/desktop/src/main/ipc.ts`
- `apps/desktop/src/main/index.ts`
- `apps/desktop/src/renderer/src/components/SettingsModal.tsx`
- `apps/desktop/src/main/db/index.ts`

### 5.4 Proposed Fix
1. **Implement `system:reset-data` IPC Handler in `ipc.ts`:**
   ```typescript
   ipcMain.handle('system:reset-data', async (_event, options?: { keepModels?: boolean }): Promise<{ success: boolean }> => {
     console.log('[IPC] Factory reset requested. Closing database and purging user data...');
     // 1. Unload model and stop folder watchers
     await WorkerManager.getInstance().unloadModel(true);
     watcherManager.stopAll();

     // 2. Close SQLite connection
     closeDatabase();

     // 3. Delete brain.sqlite, brain.sqlite-wal, brain.sqlite-shm
     const dbPath = getDatabasePath();
     for (const ext of ['', '-wal', '-shm']) {
       const p = dbPath + ext;
       if (fs.existsSync(p)) fs.unlinkSync(p);
     }

     // 4. Optionally purge models
     if (!options?.keepModels) {
       const modelsDir = getDefaultModelsDir();
       if (fs.existsSync(modelsDir)) fs.rmSync(modelsDir, { recursive: true, force: true });
     }

     // 5. Re-initialize fresh database schema
     initDatabase();
     return { success: true };
   });
   ```
2. **Add "Reset All Application Data" in SettingsModal (`Advanced` tab):**
   Render a red danger-zone card with confirmation dialog: "Are you sure? This will delete all chat history and indexed knowledge. Original files will not be touched."
3. **Add `--fresh-install` / `--clean-profile` CLI Flag in `apps/desktop/src/main/index.ts`:**
   Allows automated testing tools to run GhostBrain in an isolated temporary profile.

### 5.5 Verification Test Proof
- **Automated Test:** Run `node scripts/qa/test-reset.mjs` -> Insert dummy chat and folder -> Invoke `system:reset-data` -> Verify `brain.sqlite` is re-initialized with 0 messages and 0 watched folders.
- **Manual Verification:** Click "Reset App Data" in Settings -> Confirm -> App reloads to empty First-Run state.
- **Risk:** Medium (requires careful handling of open SQLite file handles on Windows before deletion).
- **Effort:** 3 hours.

---

```
================================================================================
CATEGORY 6: PHASE 3 QA FAILURES REMEDIATION SUITE
================================================================================
```

### 6.1 Cross-Conversation History Leak (`B1`)
- **Root Cause Evidence:** `apps/desktop/src/main/workers/rag-worker.js:605-615`:
  ```javascript
  export function getRecentChatHistory(dbOrStore, limit = 8) {
    ...
    SELECT role, content, citations FROM chat_messages WHERE is_archived = 0 ORDER BY created_at DESC LIMIT ?
  ```
  Lacks `conversation_id` filtering, mixing histories across completely separate conversations.
- **Fix:** Update function signature to `getRecentChatHistory(dbOrStore, conversationId = null, limit = 8)`. When `conversationId` is provided, append `AND conversation_id = ?` to SQL query.
- **Verification Proof:** In a database containing Conversation 1 ("Apple") and Conversation 2 ("Banana"), querying history for Conversation 2 returns only "Banana".

### 6.2 WorkerManager Concurrency Mutex & Zombie Storm (`B3`)
- **Root Cause Evidence:** `apps/desktop/src/main/workers/worker-manager.ts:57-91`:
  Concurrent calls to `init()` before `isWorkerReady` is set fork multiple child processes, orphaning background zombies.
- **Fix:** Introduce an internal `initPromise: Promise<HardwareProfile> | null = null;`. If `this.initPromise` is non-null, subsequent calls return the existing promise:
  ```typescript
  if (this.initPromise) return this.initPromise;
  this.initPromise = (async () => {
    try {
      // Fork worker, wire listeners, await ready handshake
    } finally {
      this.initPromise = null;
    }
  })();
  return this.initPromise;
  ```
- **Verification Proof:** Execute 10 concurrent `WorkerManager.getInstance().init()` calls; verify that exactly 1 child process PID is spawned and zero zombies remain.

### 6.3 Memory Reserve Enforcement Floor (`resource-governor.js:140`)
- **Root Cause Evidence:** `apps/desktop/src/main/workers/resource-governor.js:139-140`:
  Uses `Math.round(modelSizeMB * 0.65)` and checks `projectedFreeMB >= 900`, ignoring the stated 2,048 MB reserve and admitting models when free RAM is 999 MB.
- **Fix:** Set projected multiplier to `1.15` (weights + context KV buffer) and require `projectedFreeMB >= EMERGENCY_FLOOR_MB` (1,100 MB hard floor) and `projectedFreeMB >= protectedHeadroomMB` (2,048 MB) for optimal tier admission.
- **Verification Proof:** Gate 4 test harness rejects model admission when available RAM is < 2,048 MB + model footprint.

### 6.4 Greeting Prefix Routing Bypass (`B7`)
- **Root Cause Evidence:** `apps/desktop/src/main/workers/rag-worker.js:955-958`:
  `chitChatRegex` contains `(?:[\s!.,?]+.*)?$`, causing any sentence starting with "hello" or "hi" to route to `CHIT_CHAT` and skip knowledge search.
- **Fix:** Restrict greeting regex to pure greetings (e.g., `^(?:hello|hi|hey|good\s+(?:morning|evening|afternoon))[!.,?]*$`), or strip the greeting prefix and re-evaluate the remainder of the query for workspace keywords and document references before defaulting to `CHIT_CHAT`.
- **Verification Proof:** `"Hello, what is the notice period in Policy_A.md?"` successfully routes to `KNOWLEDGE_SEARCH` and retrieves `Policy_A.md`.

### 6.5 500-Character Context Clipping (`B8`)
- **Root Cause Evidence:** `apps/desktop/src/main/workers/rag-worker.js:1507`:
  `${h.text.slice(0, 500)}` arbitrarily clips all chunks to 500 characters, dropping facts deeper in the chunk (e.g. `AMBER-KITE-93` at offset 900).
- **Fix:** Remove `slice(0, 500)` and preserve the full chunk text, subject only to governor context budget (`maxCtxSize = 2048`).
- **Verification Proof:** Fact at offset 900 is included in prompt and accurately recalled by the model.

### 6.6 Unanswerable Query Hallucination Guard (`B6`)
- **Root Cause Evidence:** `packages/core/src/prompt.ts` and `rag-worker.js:1517-1518`:
  Instructs model to "ignore excerpts and answer naturally" and "never complain that the question does not make sense", forcing the model to hallucinate lunar insurance allowances.
- **Fix:** Update prompt template:
  > *"If the user's question asks about a specific topic, policy, or entity not mentioned in the provided excerpts, state clearly that the workspace files do not contain this information. Do not invent terms, numbers, or provisions."*
- **Verification Proof:** Asking about "lunar insurance" in `Policy_A.md` produces an explicit abstention rather than a fictitious 37-day allowance.

### 6.7 Settings Modal Tab Union Desync (`B10`)
- **Root Cause Evidence:** `App.tsx:317`:
  `useState<'general' | 'network' | 'llm' | 'search' | 'security' | 'indexing'>` omits `'appearance'`, `'license'`, and `'advanced'`.
- **Fix:** Type `settingsTab` as `SettingsSection` imported from `SettingsModal.tsx`.
- **Verification Proof:** `pnpm --filter @ghostbrain/desktop typecheck` passes with zero type errors when opening any of the 8 tabs.

### 6.8 Vitest SafeStorage Mocking (`B11`)
- **Root Cause Evidence:** `apps/desktop/src/main/relay-client.ts:5`:
  `import { safeStorage } from 'electron'` fails in Node.js test environment.
- **Fix:** Use dynamic import/lazy wrapper `getSafeStorage()` with fallback, or add a mock in `vitest.config.ts` / setup file.
- **Verification Proof:** `pnpm --filter @ghostbrain/desktop test` passes without crashing on electron imports.

---

## 4. Master Verification Matrix

| Defect ID | Component | Verification Test Command | Expected Result | Invalidation Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **B1** | RAG Worker | `pnpm --filter @ghostbrain/desktop test src/main/workers/rag-worker.test.ts -t "session isolation"` | 100% messages isolated by `conversation_id` | Any message from Conversation A returned in Conversation B |
| **B2** | Core Crypto | Evaluated in Phase 5 (`PLAN-security-pairing-encryption.md`) | Nonce-Before-Tag exception oracle removed | IV checked before MAC verification |
| **B3** | WorkerManager | `node scripts/qa/test-worker-concurrency.mjs` | Exactly 1 worker child process spawned across 10 concurrent calls | >1 worker PID spawned or zombie processes orphaned |
| **B4** | Desktop UI | `pnpm --filter @ghostbrain/desktop test src/renderer/src/App.test.tsx` | `onAddDirectory()` opens dialog without TypeError | `Cannot read properties of undefined` error thrown |
| **B5** | Licensing | `curl.exe -IL <configured-checkout-url>` | HTTP 200 on live checkout endpoint; offline toast when disconnected | HTTP 404 or dead link redirect |
| **B6** | Prompt Engine | `node scripts/qa/run.mjs --modes local --gate G1` | Model states lunar insurance is not mentioned in documents | Model invents 37-day allowance |
| **B7** | Intent Router | `node scripts/qa/run.mjs --modes local --gate G3` | "Hello, what is..." routes to `KNOWLEDGE_SEARCH` | Routed to `CHIT_CHAT` or search bypassed |
| **B8** | RAG Context | `node scripts/qa/run.mjs --modes local --gate G5` | Fact `AMBER-KITE-93` at offset 900 is recalled | Fact omitted due to 500-char clipping |
| **B9** | Installer | `pnpm --filter @ghostbrain/desktop test src/main/workers/model-installer.test.ts` | Async unlink retry; zero CPU spinloop | `Date.now()` busy-loop detected in profile |
| **B10**| Renderer Types | `pnpm --filter @ghostbrain/desktop typecheck` | TS2322 / tab union desync resolved | Type errors on `'license'`, `'appearance'`, `'advanced'` |
| **B11**| Test Infra | `pnpm --filter @ghostbrain/desktop test` | All test suites run cleanly in Vitest without Electron binary crash | SafeStorage import failure |

---

## 5. Security & Cryptographic Cross-Reference (Phase 5)

Defect **B2** (`Nonce-Before-Tag Crypto Exception Oracle` in `packages/core/src/crypto.ts:303` and `apps/web/src/lib/relay-client.ts:661`) represents a fundamental architectural vulnerability where cipher envelopes check IV structure prior to verifying the MAC tag.

In accordance with project phasing rules, this defect is analyzed and remediated comprehensively in **Phase 5: Security Plan Authoring (`docs/plans/PLAN-security-pairing-encryption.md`)**, which transitions GhostBrain to audited `libsodium-wrappers` / Noise Protocol (XX pattern) cryptographic envelopes.

---

## 6. Implementation Readiness & Handoff Checklist

- [x] All 6 defect categories addressed with reproduction steps, root causes, file:line evidence, proposed fixes, and verification tests.
- [x] Execution order logically sequenced to prevent regression.
- [x] Zero application code modified in `apps/` or `packages/` during Phase 4.
- [x] `PROJECT_HUB.md` updated and `PROJECT_HUB.html` synced.
- [x] `docs/02-LICENSING-AND-BILLING.md` updated with dev override and test key generation guidelines.
- [x] Plan ready for orchestrator and user review prior to Phase 5.
