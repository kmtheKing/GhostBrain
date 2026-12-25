# Offline OCR prototype on Windows

## Stage and decision

Manual prototype and laptop benchmark on `codex/offline-ocr-prototype`. Keep the prototype for local search experiments. Acceptance for a GhostBrain chat feature is **not met**. The CPU path is fast on this sample and clean printed text indexes correctly. Degraded numeric fields and chat page grounding are the main blockers.

## Files, reused services, and dependencies

- `scripts/qa/ocr-pages.py` accepts an explicit PDF and a local English Tesseract data directory. It emits one-based page records, preserves usable embedded text, and renders image-only pages in memory. The prototype caps inputs at 25 MiB and 60 pages, and skips OCR over 12 million rendered pixels per page.
- `scripts/qa/ocr-fixtures.py` generates the synthetic ground truth and PDF. `scripts/qa/ocr-benchmark.mjs` runs OCR as a child process with a two-minute deadline and `OMP_THREAD_LIMIT=1`, scores the output, and measures overlap with chat.
- The benchmark reuses the source QA adapter, the real `VectorStore` and FTS5, and GhostBrain's chat IPC handler, history handlers, local RAG worker and `node-llama-cpp`. Page identity travels in controlled `# PDF page N` index headings. The existing Electron window, relay, and manager transport are test adapters.
- The test uses the installed PyMuPDF 1.28.2 Tesseract binding, Pillow for fixtures, the official `tessdata_fast` 4.1.0 English file, and the existing read-only Qwen 2.5 0.5B Q4_K_M GGUF. The model ran on CPU with GhostBrain's 512-token compact context. PyMuPDF is a benchmark dependency. A shippable Windows runtime and redistribution decision remain open. No app dependencies, schema, source application files, or vault data were edited.
- The [recorded measurements](logs/offline-ocr-prototype-2026-11-07.json) include all three paired trials and citation responses. Synthetic temporary paths in the responses are shortened to `Scan.pdf`. The project hub and its HTML view summarize the result.

## Executed accuracy and citation checks

The Windows x64 laptop reported an i5-11400H with 12 logical processors, 15.7 GiB RAM, and an RTX 3050 with 4 GiB VRAM. OCR and chat both used the CPU. The PDF contained 24 clean printed raster pages, six low-resolution, faint, skewed raster pages, one embedded-text page, and one blank page. Only synthetic English documents were used. Character error rate normalizes whitespace. Exact-field scoring requires the expected complete numeric token.

| Measure | 200  | 300 DPI |
| --- | --- | --- |
| Clean printed text | 0% character error, 24/24 exact amounts | 0% character error, 24/24 exact amounts |
| Degraded printed text | 1.69% character error, 1/6 exact amounts | 1.96% character error, 4/6 exact amounts |
| Full PDF render and recognition, idle | 6.52 s | 11.14 s |

- **Keyword search passed 3/3.** The correct amount and physical page ranked first for Nimbus (page 2), Cobalt (page 3), and Harbor (page 7). The embedded page kept its text and the blank page added no chunks. The unmatched keyword returned zero hits.
- **Generated chat citations failed 0/3.** Three workspace questions overflowed the compact GGUF context and returned search fallback. The correct page appeared in fallback output for only one question and was second. The other two returned neighboring pages with different amounts. The pages emitted by the worker survived the chat history save/read path. Opening those pages in the real Electron viewer and restoring a viewer link across an app restart remain unverified.
- The original PDF hash matched before and after. The local QA adapter observed zero application network requests. This was a source-level local-mode check. A disconnected clean-install test and a test of the online fallback policy are still required.
- The grayscale render initially produced empty OCR output from the local binding. The same page returned its known text as RGB. The corrected benchmark uses RGB and rejects an all-empty clean sample. Early grayscale timing was discarded.

## Executed responsiveness checks

Three paired warm trials compared the same general chat prompt while OCR was idle and active. Each active trial overlapped real GGUF generation for 0.40–0.65 s. The OCR process handled all 30 scanned pages and the two controls. The existing source worker buffers model output before the first `chat:token`, so the metric is first app-visible token in the harness. It is not the engine's first generated token or a UI paint timestamp.

| Measure | OCR idle | OCR active |
| --- | --- | --- |
| Median time to first app token | 413 ms | 402 ms |
| Slowest time to first app token, three samples | 452 ms | 650 ms |
| p95 FTS round trip, 15 samples per condition | 4.05 ms | 5.72 ms |
| Median PDF processing, 200 DPI | 6.52 s in a single idle pilot | 6.62 s across three trials |

The median chat time held steady. The slowest observed chat response took 44% longer with OCR active. Three pairs do not establish a stable latency percentile. Search remained below 6 ms in this harness. The initial SQLite insertion was timed separately at 34.8 ms for 31 chunks. Concurrent index writes, long scans, sustained chat load, battery behavior, and peak memory were not measured.

`pnpm exec vitest run apps/desktop/src/main/workers/rag-foundation.test.ts apps/desktop/src/main/db/chat-timeline.test.ts` passed 8/8. Node syntax and both Python parses passed. Workspace-wide `git diff --check` reported existing trailing blank lines in two renderer files outside the prototype.

## Reproduce

Use Python with PyMuPDF and Pillow available locally. Supply a local `eng.traineddata` directory and an existing GGUF. The measured English data file SHA-256 is `7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2`.

```powershell
$ocrData = 'C:/path/to/local/tessdata'
$env:OMP_THREAD_LIMIT = '1'
python -I scripts/qa/ocr-pages.py 'C:/path/to/scan.pdf' $ocrData --dpi 200
node --experimental-vm-modules scripts/qa/ocr-benchmark.mjs 'D:/GhostBrainData/models/qwen2.5-0.5b-instruct-q4_k_m.gguf' $ocrData
```

## Integration gaps and acceptance

The manual command emits extracted text to stdout. The benchmark indexes only its own fixtures in a temporary vault. Production needs an authorized manual action, a version-aware reindex path, a packaged and reviewed OCR runtime, and typed page links through to the original page in the viewer. The current text-layer check can miss scans with a selectable header over an image-only body. No tables, handwriting, or additional languages were tested. Low aggregate character error did not protect exact amounts, so those need their own acceptance gate.

The prototype is worth taking forward as opt-in search for printed scans. Keep chat integration behind a separate gate until competing amounts reliably retrieve and cite the correct page without context overflow. Recheck speed and numeric accuracy with representative user-approved samples before changing defaults.
