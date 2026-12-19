export interface StructureChunk {
  heading: string;
  sectionOrPage: string;
  fileName: string;
  filePath: string;
  text: string;
  tokenCount: number;
  ordinal: number;
}

export interface ChunkerOptions {
  targetChars?: number;
  maxChars?: number;
  overlapChars?: number;
  filePath?: string;
  fileName?: string;
}

export interface ParsedFileMeta {
  filePath: string;
  fileName: string;
  type: string;
  sectionOrPage: string;
}

export function parseFileMetadataComment(lineOrBlock: string): ParsedFileMeta | null;
export function stripMetadataComments(text: string): string;
export function structureAwareChunkMarkdown(markdown: string, options?: ChunkerOptions): StructureChunk[];
