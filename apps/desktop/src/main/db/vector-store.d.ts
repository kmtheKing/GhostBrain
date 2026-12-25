export interface VectorHit {
  chunkId: number;
  docPath: string;
  filePath?: string;
  fileName?: string;
  headingPath?: string;
  sectionOrPage?: string;
  text: string;
  rrfScore: number;
  vectorSimilarity?: number;
  matchedTokenCount?: number;
  queryTokenCount?: number;
  tokenCoverage?: number;
  isPinned?: boolean;
  tag: string;
}

export interface SearchOptions {
  ftsOnly?: boolean;
  activeFilePath?: string | null;
  scope?: 'active_file' | 'all_folders';
}

export interface SearchResult {
  hits: VectorHit[];
  latencyMs: number;
  mode?: 'hybrid' | 'fts_only';
}

export function isIgnoredWorkspacePath(filePath: string): boolean;

export class VectorStore {
  db: any;
  dbPath: string;
  constructor(dbOrPath?: string | any);
  initSchema(): void;
  canSkipByMtime(filePath: string): boolean;
  generate256Embedding(text: string): Buffer;
  cosineSimilarity(bufA: Buffer, bufB: Buffer): number;
  chunkMarkdown(markdown: string, maxTokens?: number, options?: { targetChars?: number; maxChars?: number; overlapChars?: number; filePath?: string; fileName?: string }): any[];
  indexDocument(filePath: string, markdown: string, title?: string, type?: string): Promise<{ skipped: boolean; path: string; reason?: string }>;
  search(query: string, limit?: number, options?: SearchOptions): SearchResult;
  close(): void;
}
