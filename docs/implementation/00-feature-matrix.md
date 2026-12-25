# Task 00 — Feature matrix
Date: 2026-10-26. Working means implemented with supporting tests or historical real-I/O evidence; it does not mean every current GUI path was rerun. Partially working means implementation exists with stated gaps. Broken means a concrete contradiction or defect was observed. UI-only means no corresponding backend operation. Absent means not found in this checkout.

| Capability | Classification | Exact implementation / evidence / limitation |
|---|---|---|
| Desktop lifecycle/preload | Partially working | main/index.ts:createWindow; preload/index.ts:contextBridge whitelist; renderer/main.tsx. Builds pass; sandbox is false, unlike policy. |
| Local GGUF inference | Partially working | main/workers/rag-worker.js:hotLoadModel,processChatStream; WorkerManager.streamChat. node-llama-cpp LlamaChatSession.prompt streams real local output. Prior real Qwen run documented; not rerun here. |
| Model discovery/install | Working | workers/rag-worker.js:findLocalGgufModel; workers/model-installer.js:getModelCatalog,downloadModel,cancelDownload,deleteModel; IPC llm:* and dialog:selectModelFile. Actual disk/HTTP implementation. Catalog uses size threshold; no audit download. |
| Hardware profiling | Partially working | workers/hardware-profiler.js:detectGpuCapabilities,profileHardware; IPC system:telemetry. Real OS/native probes; tests include injected profiles. GPU availability not proven now. |
| Ingestion/format conversion | Working | workers/file-translator.js:translateFileToMarkdown; rag-worker.js:indexFolder; VectorStore.indexDocument. PDF/unpdf, DOCX/mammoth, HTML/turndown, sheets/xlsx, text/code; 25MB cap. Temporary disk tests pass. |
| File watching | Partially working | indexer/watcher.ts:FolderWatcherManager.watchFolder,synchronize,startAll,setPaused; worker reconciliation. Historical live evidence; OS rename/pause not rerun. |
| Safe file read/write | Working | workers/safe-write.js:assertSafePath,safeReadFile,safeWriteFile,createFolderOrFile; worker READ_FILE/WRITE_FILE. Watched-root and link protections; maintain boundary. |
| Learned semantic embeddings | Absent | VectorStore.generate256Embedding is hash projection; no active learned model invocation found. Nomic catalog is not implementation. |
| Hybrid retrieval | Working | db/vector-store.js:search,cosineSimilarity; rag-worker.js:executeSearch. FTS5 + BLOB projection vectors + RRF; real SQLite tests pass, semantic quality not asserted. |
| Citations/source preview | Partially working | rag-worker.js:processChatStream citation mapping; core/prompt.ts:parseCitations; renderer/App.tsx:openSource → readRagFile. Current worker documentId uses chunkId; page/line fidelity not universally verified. |
| SQLite persistence | Partially working | db/index.ts:initDatabase,getDatabasePath; schema.ts:SCHEMA_V1/V2/V3; VectorStore.initSchema. Real temporary DB tests pass; driver/path/migration risks remain. |
| SQLCipher at rest | Absent | Cipher-capable dependency present, no key application in initDatabase; worker uses plain better-sqlite3. Security settings explicitly unavailable. |
| Chat history | Partially working | IPC chat:get-history/save-message/clear-history; MainSearchArea.tsx. Real SQLite tests pass; multi-device upsert/clear integration incomplete. |
| Pairing/device authorization | Broken | IPC devices:generatePairing/list/revoke; RelayClient.handleHelloHandshake; BrowserRelayClient.pair. Browser/desktop HMAC derivation mismatch; legacy compatibility remains. |
| Encrypted shared timeline | Broken | RelayClient.sendSyncInit,broadcastMessageToPeers,broadcastStreamEvent; browser handle payload/upsert. Plaintext history leak and missing desktop streaming/upsert integration. |
| Identity/key persistence | Partially working | RelayClient.loadOrCreateIdentity uses Electron safeStorage; loadPairedDevicesFromDb reads identity_pub. Browser stores private JWK/pins in localStorage. Cross-restart real acceptance pending. |
| Cloud relay transport | Partially working | apps/relay/src/index.ts:RelaySessionDO.fetch,webSocketMessage,findTargetSockets; Worker fetch; wrangler.toml. Forwarder exists; authorization/envelope limits and deployment unverified. |
| LAN hosting/RBAC | Absent | docs/03 describes Fastify/TLS/RBAC. No implemented LAN listener/application found; network-mode labels do not constitute hosting. |
| License/entitlements | UI-only | IPC license:status hardcoded; preload activateLicense has no handler. docs/02 is planned issuance/verifier/billing. |
| Power/eco | Partially working | main/tray.ts:getPowerMode,setPowerMode; watcher pause. VRAM unloading not proven; landing eco toggle only React state. |
| Desktop themes | Partially working | renderer/App.tsx theme state and index.css; scattered colors, no shared token library. |
| Marketing | UI-only | apps/web/components/landing/LandingPage.tsx sample responses/claims; download actions alert only. |
| Speed demo | UI-only | DemoSandbox.tsx:SAMPLE_VAULT (8 static records), filteredResults substring filter. Claims 1420 records and fixed 1.8ms, not engine benchmark. |
| Mobile companion | Broken | apps/web/components/remote/MobileRemote.tsx plus useRelayClient/BrowserRelayClient. Real WebCrypto code exists but mismatched pairing prevents verified use. |
| Native mobile/offline PWA | Absent | No native mobile package or service worker/manifest implementation found in inventory. |
| Installer/update distribution | Absent | No desktop packaging/release script in manifest. Landing alerts do not download installers. |

Paths beginning main/, renderer/ or preload/ are under apps/desktop/src. No new backend API or supported feature is inferred from UI labels or specifications.

