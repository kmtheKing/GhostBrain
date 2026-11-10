import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scoreFixture, compareRuns, RUBRIC_VERSION, containsFact, triadVerdict } from './scoring.mjs';
import { acquireLock, validateBaseline, saveBaseline } from './persistence.mjs';
import { normalizeProbeOutcome } from './probe-outcome.mjs';

let checks = 0;
const check = (name, callback) => { callback(); checks++; console.log(`PASS ${name}`); };
const fact = 'AMBER-KITE-93', hit = { docPath: 'Policy.md', text: `Code is ${fact}` };
const input = { response: `Code is ${fact}`, retrieved: [hit], injected: hit.text, expectedFact: fact, expectedDocument: 'Policy.md', generated: true };
check('exact supported target fact', () => { const score = scoreFixture(input); assert.equal(score.groundedness, 1); assert.equal(score.answerRelevance, 1); });
check('hallucinated target without injected evidence', () => assert.equal(scoreFixture({ ...input, injected: '' }).groundedness, 0));
check('distractor retrieval fails relevance', () => assert.equal(scoreFixture({ ...input, retrieved: [{ docPath: 'Garden.md', text: 'Rosemary' }] }).contextRelevance, 0));
check('faithful irrelevant answer is not relevant', () => { const score = scoreFixture({ ...input, response: 'Rosemary is a plant', injected: 'Rosemary is a plant' }); assert.equal(score.answerRelevance, 0); assert.equal(score.groundedness, null); });
check('search-only cannot earn generation scores', () => { const score = scoreFixture({ ...input, generated: false }); assert.equal(score.groundedness, null); assert.equal(score.answerRelevance, null); });
check('empty response cannot earn generation scores', () => assert.equal(scoreFixture({ ...input, response: '' }).groundedness, null));
check('retrieval and prompt omission differ', () => { const score = scoreFixture({ ...input, injected: '' }); assert.equal(score.factRetrieved, true); assert.equal(score.factInjected, false); });
check('frozen context threshold enforced', () => { const score = scoreFixture({ ...input, retrieved: [hit, { docPath: 'Garden.md', text: 'Rosemary' }] }); assert.equal(score.contextRelevance, 0.5); assert.equal(triadVerdict(score, true), 'FAIL'); });
check('poor retrieval still fails without generation', () => assert.equal(triadVerdict({ contextRelevance: 0.5 }, false), 'FAIL'));
check('provenance UUID is not evidence', () => { assert.equal(containsFact('<!-- FILE: C:/tmp/37/Policy.md -->', '37'), false); assert.equal(containsFact('[S1] File: C:/tmp/29/Policy.md', '29'), false); });
check('numeric fragments are not exact target facts', () => { assert.equal(containsFact('notice 137 days', '37'), false); assert.equal(containsFact('notice 37 days', '37'), true); });
const run = { id: 'fixture-run', mode: 'search', cohort: 'same', complete: true, results: [], summary: { pass: 1, fail: 0, blocked: 0, contextRelevance: 1, targetFactGroundednessProxy: null, targetAnswerRelevanceProxy: null } };
check('new cohort has no fabricated comparison', () => assert.equal(compareRuns([{ ...run, cohort: 'other' }], run).delta, null));
check('comparable cohort calculates real delta', () => assert.equal(compareRuns([{ ...run, summary: { ...run.summary, contextRelevance: 0.5 } }], run).delta.contextRelevance, 0.5));
check('incomplete history cannot become baseline', () => assert.equal(compareRuns([{ ...run, complete: false }], run).status, 'NO_COMPARABLE_BASELINE'));
check('incomplete current run cannot compare', () => assert.equal(compareRuns([run], { ...run, complete: false }).status, 'NO_COMPARABLE_BASELINE'));
check('nonzero exit overrides reported completion', () => assert.equal(normalizeProbeOutcome({ status: 'COMPLETED', processExit: { code: 1 }, diagnostics: '' }).status, 'ERROR'));
check('cleanup error overrides reported completion', () => assert.equal(normalizeProbeOutcome({ status: 'COMPLETED', processExit: { code: 0 }, diagnostics: 'CLEANUP ERROR: lock' }).status, 'ERROR'));
check('deadline overrides reported completion', () => assert.equal(normalizeProbeOutcome({ status: 'COMPLETED', processExit: { code: 0 }, diagnostics: 'QA per-mode deadline exceeded' }).status, 'ERROR'));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostbrain-rag-controls-'));
try {
  const filename = path.join(temp, 'baseline.json'), lockfile = filename + '.lock';
  const baseline = { schemaVersion: 1, rubricVersion: RUBRIC_VERSION, runs: [run], routingPatterns: {}, contextWindowObservations: [] };
  check('schema rejects wrong rubric', () => assert.throws(() => validateBaseline({ ...baseline, rubricVersion: 'changed' })));
  check('schema rejects fabricated out-of-range score', () => assert.throws(() => validateBaseline({ ...baseline, runs: [{ ...run, summary: { ...run.summary, contextRelevance: 2 } }] })));
  check('schema rejects duplicate run IDs', () => assert.throws(() => validateBaseline({ ...baseline, runs: [run, run] })));
  const release = acquireLock(lockfile);
  check('concurrent baseline writer denied', () => assert.throws(() => acquireLock(lockfile), { code: 'EEXIST' }));
  release();
  check('lock releases for next run', () => { const unlock = acquireLock(lockfile); unlock(); });
  check('atomic persistence round trip', () => { saveBaseline(filename, baseline); assert.deepEqual(JSON.parse(fs.readFileSync(filename, 'utf8')), baseline); assert.equal(fs.readdirSync(temp).filter(f => f.endsWith('.tmp')).length, 0); });
} finally {
  if (path.dirname(path.resolve(temp)) !== path.resolve(os.tmpdir()) || !path.basename(temp).startsWith('ghostbrain-rag-controls-')) throw new Error('Bad cleanup path');
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log(`${checks} meaningful evaluator controls passed; fixtures deleted.`);
