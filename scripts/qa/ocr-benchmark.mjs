import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createSourceAdapter } from './source-adapter.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const [modelArg, tessdataArg] = process.argv.slice(2);
if (!modelArg || !tessdataArg) throw new Error('Usage: node --experimental-vm-modules ocr-benchmark.mjs MODEL.gguf TESSDATA_DIR');
const model = fs.realpathSync(modelArg);
const tessdata = fs.realpathSync(tessdataArg);
const sha256 = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const traineddataSha256 = sha256(path.join(tessdata, 'eng.traineddata'));
const python = 'python';
const env = { ...process.env, OMP_THREAD_LIMIT: '1' };

function startScan(pdf, dpi) {
  const startedAt = performance.now();
  const child = spawn(python, ['-I', path.join(here, 'ocr-pages.py'), pdf, tessdata, '--dpi', String(dpi)], {
    env, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'], timeout: 120_000,
  });
  let firstOcrAt, pageCount, renderer, resolveStarted, parseError;
  const pages = [];
  const started = new Promise(resolve => { resolveStarted = resolve; });
  const lines = createInterface({ input: child.stdout });
  lines.on('line', line => {
    try {
      const row = JSON.parse(line);
      if (row.pageCount) ({ pageCount, renderer } = row);
      if (row.page) pages.push(row);
      if (row.ocrStart && !firstOcrAt) {
        firstOcrAt = performance.now();
        resolveStarted(true);
      }
    } catch (error) {
      parseError = error;
      child.kill();
    }
  });
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code, signal) => {
      resolveStarted(false);
      if (parseError || code !== 0 || !pageCount || pages.length !== pageCount || pages.some((row, i) => row.page !== i + 1)) {
        reject(parseError || new Error(`OCR process failed or returned incomplete pages (exit ${code}, signal ${signal})`));
        return;
      }
      const endedAt = performance.now();
      resolve({ pages, renderer, firstOcrAt, endedAt, elapsedMs: endedAt - startedAt });
    });
  });
  return { started, done, stop: () => child.kill() };
}

const normalize = text => text.normalize('NFC').replace(/\s+/g, ' ').trim();
function editDistance(expected, actual) {
  let prev = Array.from({ length: actual.length + 1 }, (_, i) => i);
  for (let i = 1; i <= expected.length; i++) {
    const next = [i];
    for (let j = 1; j <= actual.length; j++) {
      next[j] = Math.min(prev[j] + 1, next[j - 1] + 1, prev[j - 1] + Number(expected[i - 1] !== actual[j - 1]));
    }
    prev = next;
  }
  return prev[actual.length];
}

const hasField = (text, field) => text.match(/\b\d+\b/g)?.includes(field) ?? false;
function score(pages, truth) {
  return Object.fromEntries(['clean', 'degraded', 'embedded', 'blank'].map(kind => {
    const group = truth.filter(row => row.kind === kind);
    let edits = 0, chars = 0, exactFields = 0, recognized = 0;
    for (const row of group) {
      const result = pages[row.page - 1];
      const expected = normalize(row.text), actual = normalize(result.text);
      edits += editDistance(expected, actual);
      chars += expected.length;
      exactFields += Number(Boolean(row.field && hasField(result.text, row.field)));
      recognized += Number(Boolean(actual));
    }
    return [kind, { pages: group.length, recognized, exactFields, characterErrorRate: chars ? edits / chars : null }];
  }));
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostbrain-ocr-'));
let adapter;
try {
  const fixtures = path.join(temp, 'fixtures');
  fs.mkdirSync(fixtures);
  fs.mkdirSync(path.join(temp, 'models'));
  execFileSync(python, ['-I', path.join(here, 'ocr-fixtures.py'), fixtures], { timeout: 30_000, windowsHide: true });
  const pdf = path.join(fixtures, 'Scan.pdf');
  const initialHash = sha256(pdf);
  const truth = JSON.parse(fs.readFileSync(path.join(fixtures, 'truth.json'), 'utf8'));
  console.error('Measuring 200 and 300 DPI on the same PDF');
  const pilot200 = await startScan(pdf, 200).done;
  const pilot300 = await startScan(pdf, 300).done;
  assert.equal(pilot200.pages[30].method, 'embedded');
  assert.equal(pilot200.pages[31].method, 'no-text-recognized');
  const accuracy200 = score(pilot200.pages, truth), accuracy300 = score(pilot300.pages, truth);
  assert.ok(accuracy200.clean.recognized > 0, 'No clean scan text recovered. Timing would not represent successful OCR.');
  console.error('Loading GhostBrain source and local GGUF');
  adapter = await createSourceAdapter({ repo, temp, mode: 'local' });
  const { rag, manager, database, invoke, events, network } = adapter;
  const store = rag.getVectorStore();
  database.prepare('INSERT INTO watched_folders (abs_path,label,is_enabled,created_at) VALUES (?,?,1,?)').run(fixtures, 'OCR prototype', Date.now());
  // Controlled headings carry page identity through GhostBrain's existing chunk/index path.
  const markdown = pilot200.pages.filter(row => row.text).map(row => `# PDF page ${row.page}\n${normalize(row.text)}`).join('\n\n');
  const indexStart = performance.now();
  const index = await store.indexDocument(pdf, markdown, 'Scan.pdf', 'pdf');
  const indexMs = performance.now() - indexStart;
  assert.equal(index.skipped, false);
  const loaded = await manager.hotLoadModel(model);
  assert.equal(loaded.success, true, loaded.reason);

  let sequence = 0;
  async function ask(query, contextMode = 'workspace') {
    const streamId = `ocr-${++sequence}`;
    const start = performance.now();
    let inferenceAt, firstTokenAt, done, fellBack = false;
    const chunks = [];
    const push = events.push;
    events.push = function (...items) {
      for (const event of items) {
        const { channel, payload } = event;
        if (channel === 'rag:thought-step') {
          if (/Running local GGUF synthesis/.test(String(payload))) inferenceAt = performance.now();
          if (/Generating RRF file citations/.test(String(payload))) fellBack = true;
        }
        if (payload?.streamId !== streamId) continue;
        if (channel === 'chat:token' && payload.delta) {
          firstTokenAt ??= performance.now();
          chunks.push(payload.delta);
        }
        if (channel === 'chat:done') done = payload;
      }
      return push.apply(this, items);
    };
    try {
      await invoke('chat:ask', { streamId, query, contextMode, engineMode: 'local', isAirGapped: true });
    } finally {
      events.push = push;
    }
    assert.ok(firstTokenAt && done, 'Expected a completed response');
    return { inferenceAt, firstTokenMs: firstTokenAt - start, endedAt: performance.now(), totalMs: performance.now() - start, text: chunks.join(''), citations: done.citations || [], generated: Boolean(inferenceAt) && !fellBack };
  }

  const queryFor = name => `What is the approved reimbursement limit for the ${name} project in Scan.pdf? Give the exact amount and cite your source.`;
  const pageOf = value => Number(/^# PDF page (\d+)$/.exec(value?.headingPath)?.[1]) || null;
  const citationChecks = [];
  const chatMessages = [];
  for (const [name, page] of [['Nimbus', 2], ['Cobalt', 3], ['Harbor', 7]]) {
    const query = queryFor(name);
    const field = truth[page - 1].field;
    const hits = await manager.search({ query: name, limit: 5, ftsOnly: true });
    const chat = await ask(query);
    const cited = chat.citations.filter(c => chat.text.includes(c.tag));
    citationChecks.push({ name, page, field, searchPage: pageOf(hits[0]), searchExact: hasField(hits[0]?.text || '', field), answerExact: hasField(chat.text, field), generated: chat.generated, citedPages: Array.from(cited, pageOf), returnedPages: Array.from(chat.citations, pageOf), answer: chat.text });
    chatMessages.push({ id: `ocr-${name}`, conversationId: 'ocr', role: 'assistant', content: chat.text, citations: chat.citations, timestamp: Date.now() });
  }
  const negative = await manager.search({ query: 'unobtainium', limit: 5, ftsOnly: true });
  const blankIndexed = Boolean(database.prepare("SELECT 1 FROM fts_chunks WHERE heading_path = '# PDF page 32'").get());
  const trials = [];
  async function searchLatency() {
    const samples = [];
    for (let i = 0; i < 5; i++) {
      const start = performance.now();
      await manager.search({ query: 'Nimbus', limit: 5, ftsOnly: true });
      samples.push(performance.now() - start);
      await new Promise(resolve => setTimeout(resolve, 75));
    }
    return samples;
  }

  async function askSpeedPrompt() {
    const chat = await ask('In three sentences, explain why rainbows form.', 'chat');
    assert.ok(chat.generated, 'Timing requires a real local model response, rather than the search fallback');
    return chat;
  }
  await askSpeedPrompt();
  for (let trial = 1; trial <= 3; trial++) {
    console.error(`Paired local chat trial ${trial}/3`);
    let idle, busy;
    async function measureIdle() {
      const [chat, searchMs] = await Promise.all([askSpeedPrompt(), searchLatency()]);
      return { firstTokenMs: chat.firstTokenMs, chatMs: chat.totalMs, searchMs };
    }
    if (trial % 2) idle = await measureIdle();
    const job = startScan(pdf, 200);
    job.done.catch(() => {});
    try {
      assert.ok(await job.started, 'Expected at least one OCR page');
      const [scan, chat, searchMs] = await Promise.all([job.done, askSpeedPrompt(), searchLatency()]);
      const overlapMs = Math.max(0, Math.min(scan.endedAt, chat.endedAt) - Math.max(scan.firstOcrAt, chat.inferenceAt));
      assert.ok(overlapMs > 0, 'Chat and OCR must overlap');
      busy = { firstTokenMs: chat.firstTokenMs, chatMs: chat.totalMs, searchMs, overlapMs, scanMs: scan.elapsedMs };
    } finally {
      job.stop();
      await job.done.catch(() => {});
    }
    if (!idle) idle = await measureIdle();
    trials.push({ trial, idle, busy });
  }

  for (const message of chatMessages) assert.equal(await invoke('chat:save-message', message), true);
  const history = await invoke('chat:get-history', 'ocr');
  const historyPages = Object.fromEntries(history.map(message => [message.id, Array.from(message.citations || [], pageOf)]));
  for (const row of citationChecks) assert.deepEqual(historyPages[`ocr-${row.name}`], row.returnedPages);
  assert.equal(network.length, 0);
  assert.equal(sha256(pdf), initialHash);
  console.log(JSON.stringify({
    model: path.basename(model), traineddataSha256, renderer: pilot200.renderer, pdfBytes: fs.statSync(pdf).size,
    cpu: os.cpus()[0]?.model, logicalCores: os.cpus().length, ramBytes: os.totalmem(), ompThreadLimit: env.OMP_THREAD_LIMIT,
    pilot: { dpi200: { ms: pilot200.elapsedMs, accuracy: accuracy200 }, dpi300: { ms: pilot300.elapsedMs, accuracy: accuracy300 } },
    index: { ms: indexMs, chunks: database.prepare('SELECT count(*) AS n FROM fts_chunks').get().n, blankIndexed },
    citationChecks, persistedCitationPages: historyPages, negativeSearchHits: negative.length, trials,
    observedAppNetworkAttempts: network.length, sourceUnchanged: true,
  }, null, 2));
} finally {
  try { await adapter?.close(); }
  finally {
    const resolved = fs.realpathSync(temp);
    if (path.dirname(resolved) === fs.realpathSync(os.tmpdir()) && path.basename(resolved).startsWith('ghostbrain-ocr-')) {
      fs.rmSync(resolved, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  }
}
