import fs from 'node:fs';
import { RUBRIC_VERSION } from './scoring.mjs';

export function acquireLock(filename) {
  const fd = fs.openSync(filename, 'wx');
  try { fs.writeFileSync(fd, JSON.stringify({ pid: process.pid, createdAt: new Date().toISOString() })); }
  catch (error) { fs.closeSync(fd); fs.unlinkSync(filename); throw error; }
  return () => { fs.closeSync(fd); fs.unlinkSync(filename); };
}
export function validateBaseline(baseline) {
  if (!baseline || baseline.schemaVersion !== 1 || baseline.rubricVersion !== RUBRIC_VERSION || !Array.isArray(baseline.runs) || !baseline.routingPatterns || !Array.isArray(baseline.contextWindowObservations)) throw new Error('Incompatible baseline schema/rubric; explicit migration required');
  const ids = new Set();
  for (const run of baseline.runs) {
    if (typeof run.id !== 'string' || ids.has(run.id) || !['search', 'local', 'online'].includes(run.mode) || typeof run.cohort !== 'string' || typeof run.complete !== 'boolean' || !Array.isArray(run.results) || !run.summary) throw new Error('Invalid baseline run shape or duplicate ID');
    ids.add(run.id);
    for (const count of ['pass', 'fail', 'blocked']) if (!Number.isInteger(run.summary[count]) || run.summary[count] < 0) throw new Error('Invalid baseline outcome count');
    for (const metric of ['contextRelevance', 'targetFactGroundednessProxy', 'targetAnswerRelevanceProxy']) { const value = run.summary[metric]; if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1)) throw new Error('Invalid baseline metric'); }
    if (run.results.some(r => !Number.isInteger(r.gate) || r.gate < 1 || r.gate > 7 || !['PASS', 'FAIL', 'BLOCKED', 'NOT EXERCISED'].includes(r.verdict))) throw new Error('Invalid baseline case verdict');
  }
  return baseline;
}
export function saveBaseline(filename, baseline) {
  validateBaseline(baseline);
  const staging = filename + `.${process.pid}.tmp`;
  try { fs.writeFileSync(staging, JSON.stringify(baseline, null, 2) + '\n'); fs.renameSync(staging, filename); }
  finally { if (fs.existsSync(staging)) fs.unlinkSync(staging); }
}
