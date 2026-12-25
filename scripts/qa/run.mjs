import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fork } from 'node:child_process';
import crypto from 'node:crypto';
import { hash, mean, compareRuns, recommendations, RUBRIC_VERSION, THRESHOLDS } from './scoring.mjs';
import { acquireLock, validateBaseline, saveBaseline } from './persistence.mjs';
import { normalizeProbeOutcome } from './probe-outcome.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const value = flag => { const i = process.argv.indexOf(flag); return i < 0 ? undefined : process.argv[i + 1]; };
const modes = (value('--modes') || 'search,local,online').split(',');
if (modes.some(m => !['search', 'local', 'online'].includes(m))) throw new Error('Supported --modes: search,local,online');
const model = value('--model') ? path.resolve(value('--model')) : null;
const timeoutMs = Number(value('--timeout-ms') || 900000);
if (!Number.isFinite(timeoutMs) || timeoutMs < 1000 || timeoutMs > 1800000) throw new Error('--timeout-ms must be 1000..1800000 per mode');
const baselinePath = path.join(here, 'rag_triad_baseline.json'), lockPath = baselinePath + '.lock';
const releaseLock = acquireLock(lockPath);
let activeChild;
const fingerprint = roots => {
  const files = {};
  function walk(root) { if (!fs.existsSync(root)) return; for (const item of fs.readdirSync(root, { withFileTypes: true })) { const p = path.join(root, item.name); if (item.isDirectory()) walk(p); else if (item.isFile()) files[path.relative(repo, p).replaceAll('\\', '/')] = hash(fs.readFileSync(p)); } }
  roots.forEach(walk); return files;
};
const sources = ['apps/desktop/src', 'apps/web/src', 'packages/core/src', 'packages/shared-types/src'].map(p => path.join(repo, p));
let baseline;
try {
  const before = fingerprint(sources);
  const harness = Object.fromEntries(fs.readdirSync(here).filter(f => f.endsWith('.mjs')).sort().map(f => [f, hash(fs.readFileSync(path.join(here, f)))]));
  baseline = fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, 'utf8')) : { schemaVersion: 1, rubricVersion: RUBRIC_VERSION, runs: [], routingPatterns: {}, contextWindowObservations: [] };
  validateBaseline(baseline);
  const runs = [];
  let modelIdentity = null;
  if (model && fs.existsSync(model)) {
    const digest = crypto.createHash('sha256');
    for await (const chunk of fs.createReadStream(model)) digest.update(chunk);
    modelIdentity = { name: path.basename(model), bytes: fs.statSync(model).size, sha256: digest.digest('hex') };
  }
  for (const mode of modes) {
    const id = `${new Date().toISOString().replace(/[:.]/g, '-')}-${mode}`;
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostbrain-rag-triad-'));
    let outcome;
    try {
      outcome = await new Promise(resolve => {
        let result, errors = '', settled = false;
        const child = fork(path.join(here, 'probe.mjs'), [], { cwd: temp, execArgv: ['--experimental-vm-modules', '--max-old-space-size=1024'], env: { ...process.env, GHOSTBRAIN_FORCE_CPU: '1', HOME: temp, USERPROFILE: temp, XDG_CACHE_HOME: path.join(temp, 'cache'), TEMP: temp, TMP: temp, OPENROUTER_API_KEY: mode === 'online' ? process.env.OPENROUTER_API_KEY || '' : '' }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
        activeChild = child;
        const timer = setTimeout(() => { errors += '\nQA per-mode deadline exceeded'; child.kill(); }, timeoutMs);
        const finish = extra => { if (settled) return; settled = true; clearTimeout(timer); activeChild = null; resolve(normalizeProbeOutcome({ ...(result || { mode, status: 'ERROR', results: [] }), ...extra, diagnostics: errors.slice(-12000) })); };
        child.stdout.on('data', () => {}); // model diagnostics contain paths, not useful as evidence; errors retained below.
        child.stderr.on('data', chunk => { errors = (errors + String(chunk)).slice(-12000); });
        child.on('message', msg => { if (msg.result) result = msg.result; if (msg.cleanupError) errors += `\nCLEANUP ERROR: ${msg.cleanupError}`; if (msg.progress) console.log(`${mode}: ${msg.progress.id} ${msg.progress.verdict}`); });
        child.on('error', error => finish({ status: 'ERROR', error: error.message }));
        child.on('exit', (code, signal) => finish({ processExit: { code, signal } }));
        child.send({ repo, temp, mode, model, routingPriorities: Object.entries(baseline.routingPatterns).filter(([key, pattern]) => key.startsWith(mode + ':') && pattern.verdict === 'FAIL').map(([key]) => key.slice(mode.length + 1)) });
      });
    } finally {
      const resolved = path.resolve(temp), tempParent = path.resolve(os.tmpdir());
      if (path.dirname(resolved) !== tempParent || !path.basename(resolved).startsWith('ghostbrain-rag-triad-')) throw new Error('Temporary cleanup containment check failed');
      fs.rmSync(resolved, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
    const results = outcome.results || [];
    const summary = {
      pass: results.filter(r => r.verdict === 'PASS').length,
      fail: results.filter(r => r.verdict === 'FAIL').length,
      blocked: results.filter(r => r.verdict === 'BLOCKED').length,
      contextRelevance: mean(results.map(r => r.metrics?.contextRelevance)),
      targetFactGroundednessProxy: mean(results.map(r => r.metrics?.groundedness)),
      targetAnswerRelevanceProxy: mean(results.map(r => r.metrics?.answerRelevance))
    };
    const cohort = hash({ mode, model: mode === 'local' ? modelIdentity : mode === 'online' ? 'provider-routed-model-unidentified-no-quality-comparison' : null, harness, rubric: RUBRIC_VERSION, fixtureVersion: 1, config: 'forcedCPU-liveGovernor-defaultContext' });
    const run = { id, timestamp: new Date().toISOString(), mode, cohort, complete: outcome.status === 'COMPLETED' && outcome.processExit?.code === 0 && mode !== 'online' && !outcome.diagnostics?.includes('CLEANUP ERROR'), rubricVersion: RUBRIC_VERSION, thresholds: THRESHOLDS, harnessFingerprint: hash(harness), sourceFingerprints: before, model: mode === 'local' ? modelIdentity : null, summary, ...outcome, cleanup: { temporaryFixturesDeleted: !fs.existsSync(temp) } };
    run.comparison = compareRuns(baseline.runs, run);
    run.recommendations = recommendations(results);
    baseline.runs.push(run); runs.push(run);
    for (const r of results.filter(r => r.expectedIntent)) baseline.routingPatterns[`${mode}:${r.id}`] = { observedIntent: r.intent, expectedIntent: r.expectedIntent, verdict: r.verdict, runId: id };
    for (const r of results.filter(r => r.gate === 5)) baseline.contextWindowObservations.push({ runId: id, mode, fixture: r.fixture, factRetrieved: r.metrics?.factRetrieved, factInjected: r.metrics?.factInjected, runtimeContextTokens: mode === 'local' ? 2048 : null, observedCapChars: 500, note: 'Recorded code path setting, not a discovered safe threshold.' });
    console.log(JSON.stringify({ mode, status: outcome.status, summary, comparison: run.comparison, cleanup: run.cleanup }));
  }
  const after = fingerprint(sources);
  if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error('Application source changed during evaluation; baseline not updated');
  baseline.lastPreservation = { sourceFiles: Object.keys(before).length, unchanged: true, sourceFingerprint: hash(before) };
  saveBaseline(baselinePath, baseline);
  fs.mkdirSync(path.join(here, 'runs'), { recursive: true });
  const resultPath = path.join(here, 'runs', `${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(resultPath, JSON.stringify({ rubricVersion: RUBRIC_VERSION, scoring: 'Uncalibrated deterministic fixture proxies; not TruLens/Ragas/ARES implementation or all-claim semantic scoring.', sourcePreservation: baseline.lastPreservation, runs }, null, 2) + '\n');
  console.log(`Saved ${resultPath}`);
  process.exitCode = runs.some(r => r.status === 'ERROR' || r.summary.fail > 0) ? 1 : runs.some(r => r.status === 'BLOCKED' || r.summary.blocked > 0) ? 2 : 0;
} finally {
  if (activeChild) activeChild.kill();
  releaseLock();
}
