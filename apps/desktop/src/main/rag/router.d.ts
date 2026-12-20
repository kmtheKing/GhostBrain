export type RagIntent = 'CHITCHAT' | 'APP_HELP' | 'DOC_QA' | 'DOC_DRAFT';
export type LegacySemanticIntent = 'CHIT_CHAT' | 'KNOWLEDGE_SEARCH' | 'WORKSPACE_EDIT';

export interface HistoryTurn {
  role?: string;
  content?: string;
  citations?: Array<{ relPath?: string; docPath?: string; filePath?: string }>;
}

export interface RewrittenQueryResult {
  searchQuery: string;
  originalQuery: string;
  wasRewritten: boolean;
  inferredActiveFile: string | null;
}

export function classifyRagIntent(rawQuery: string, history?: HistoryTurn[]): RagIntent;
export function classifyLegacySemanticIntent(rawQuery: string, history?: HistoryTurn[]): LegacySemanticIntent;
export function rewriteFollowUpQuery(
  rawQuery: string,
  recentHistory?: HistoryTurn[],
  activeFilePath?: string | null
): RewrittenQueryResult;
