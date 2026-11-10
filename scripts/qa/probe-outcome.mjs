export function normalizeProbeOutcome(outcome) {
  const errors = [];
  if (outcome.processExit?.code !== 0 || outcome.processExit?.signal) errors.push(`Evaluator exited unsuccessfully (${outcome.processExit?.code ?? 'no code'}, ${outcome.processExit?.signal ?? 'no signal'})`);
  if (/CLEANUP ERROR:|QA per-mode deadline exceeded/.test(outcome.diagnostics || '')) errors.push('Evaluator cleanup failed or its deadline expired');
  return errors.length ? { ...outcome, status: 'ERROR', error: [outcome.error, ...errors].filter(Boolean).join('; ') } : outcome;
}
