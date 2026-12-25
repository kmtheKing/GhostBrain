import crypto from 'node:crypto';

export const RUBRIC_VERSION = 'fixture-proxy-v1';
export const THRESHOLDS = Object.freeze({ contextRelevance: 1, groundedness: 1, answerRelevance: 1 });
export const hash = value => crypto.createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest('hex');
export const mean = values => { const nums = values.filter(x => typeof x === 'number' && Number.isFinite(x)); return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null; };
export const cleanEvidence = value => String(value || '').replace(/<!--[\s\S]*?-->/g, '').replace(/^(?:\[S\d+\]\s*)?(?:File|Document):[^\n]*$/gmi, '');
export function containsFact(text, fact) {
  const escaped = fact.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^\\p{L}\\p{N}_])${escaped}(?=$|[^\\p{L}\\p{N}_])`, 'u').test(cleanEvidence(text));
}
export function triadVerdict(metrics, generated) {
  if (metrics.contextRelevance < THRESHOLDS.contextRelevance) return 'FAIL';
  if (!generated) return 'BLOCKED';
  return metrics.groundedness >= THRESHOLDS.groundedness && metrics.answerRelevance >= THRESHOLDS.answerRelevance ? 'PASS' : 'FAIL';
}
export function scoreFixture({ response, retrieved = [], injected = '', expectedFact, expectedDocument, generated = false }) {
  const relevant = retrieved.filter(h => containsFact(h.text, expectedFact));
  const contextRelevance = retrieved.length ? relevant.length / retrieved.length : 0;
  const factRetrieved = relevant.length > 0, factInjected = containsFact(injected, expectedFact);
  const answerHasFact = containsFact(response, expectedFact);
  // Exact synthetic fact checks, NOT semantic TruLens/Ragas/ARES or full claim entailment.
  return {
    method: RUBRIC_VERSION, semanticJudge: 'NOT EXERCISED', evaluatedClaims: 'target fixture fact only; not all generated claims',
    contextRelevance,
    groundedness: generated && response.trim() ? (answerHasFact ? Number(factInjected) : null) : null,
    answerRelevance: generated && response.trim() ? Number(answerHasFact) : null,
    expectedFactCorrect: generated ? answerHasFact : null,
    factRetrieved, factInjected,
    expectedDocumentRetrieved: retrieved.some(h => h.docPath.endsWith(expectedDocument)),
    limitations: 'Only exact fixture target fact evaluated; other answer claims and paraphrases need calibrated semantic/human review. Search-only generation metrics are null.'
  };
}
export function compareRuns(previous, run) {
  if (!run.complete) return { status: 'NO_COMPARABLE_BASELINE', previousRunId: null, delta: null };
  const comparable = previous.filter(p => p.cohort === run.cohort && p.complete).at(-1);
  if (!comparable) return { status: 'NO_COMPARABLE_BASELINE', previousRunId: null, delta: null };
  const delta = Object.fromEntries(Object.entries(run.summary).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, typeof comparable.summary[k] === 'number' ? v - comparable.summary[k] : null]));
  return { status: 'COMPARABLE', previousRunId: comparable.id, delta };
}
export function recommendations(results) {
  const failed = gate => results.some(r => r.gate === gate && r.verdict === 'FAIL');
  return [
    failed(2) || failed(3) ? 'Replace broad greeting/keyword prefix routing with tested multilingual intent decisions; preserve explicit chat/workspace boundaries.' : null,
    failed(4) ? 'Persist physical byte size in inventory fallback and use an unknown state when size is unavailable; do not render fabricated zero.' : null,
    failed(5) ? 'Replace blind per-chunk 500-character clipping with token-budgeted context assembly preserving query-relevant spans; retain citation provenance.' : null,
    failed(6) ? 'Scope worker history retrieval by conversation ID and clear only the intended session state, including explicit supplied-history fallback behavior.' : null,
    failed(7) ? 'Separate internal policy from user content and enforce adversarial output checks without confusing truthful capability descriptions with verbatim leakage.' : null,
    results.some(r => r.metrics?.contextRelevance === 0) ? 'Evaluate learned semantic embeddings and relevance ranking against held-out fixture questions before changing retrieval.' : null,
    'Calibrate semantic claim entailment and answer relevance on human-labeled examples before treating these deterministic proxies as quality certification.'
  ].filter(Boolean);
}
