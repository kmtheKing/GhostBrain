import type { RagIntent } from './router.js';

export type ConfidenceState = 'SUPPORTED' | 'PARTIAL' | 'ABSTAIN';

export interface ConfidenceGateResult<THit = any> {
  state: ConfidenceState;
  hits: THit[];
  specificTokens: string[];
  matchedSpecificTokens: string[];
}

export interface CompactPromptOptions {
  intent?: RagIntent;
  hits?: any[];
  memoryPreamble?: string;
  confidenceState?: ConfidenceState;
}

export interface ThinkTagStripper {
  push(chunk: string): void;
  flush(): string;
  getVisibleText(): string;
  getHiddenCharCount(): number;
}

export const GHOSTBRAIN_APP_KNOWLEDGE: string;

export function evaluateConfidenceGate<THit = any>(
  rawQuery: string,
  hits?: THit[],
  options?: { intent?: RagIntent }
): ConfidenceGateResult<THit>;

export function formatCompactSourceBlock(hits?: any[]): string;
export function buildCompactSystemPrompt(options?: CompactPromptOptions): string;
export function buildAppHelpResponse(rawQuery?: string): string;
export function createThinkTagStripper(onVisibleChunk?: (chunk: string) => void): ThinkTagStripper;
