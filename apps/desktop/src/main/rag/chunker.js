import path from 'path';

const META_COMMENT_REGEX = /<!--\s*FILE:\s*([^|]+?)\s*(?:\|\s*TYPE:\s*([^|]+?)\s*)?(?:\|\s*PAGE:\s*([^|>]+?)\s*)?-->/gi;

/**
 * Parses a leading or inline <!-- FILE: ... | TYPE: ... | PAGE: ... --> comment.
 */
export function parseFileMetadataComment(lineOrBlock) {
  if (!lineOrBlock || typeof lineOrBlock !== 'string') return null;
  META_COMMENT_REGEX.lastIndex = 0;
  const match = META_COMMENT_REGEX.exec(lineOrBlock);
  if (!match) return null;
  const filePath = (match[1] || '').trim();
  const type = (match[2] || '').trim();
  const pageRaw = (match[3] || '').trim();
  const sectionOrPage = pageRaw ? (/^\d+$/.test(pageRaw) ? `Page ${pageRaw}` : pageRaw) : '';
  return {
    filePath,
    fileName: filePath ? path.basename(filePath) : '',
    type,
    sectionOrPage
  };
}

/**
 * Removes GhostBrain internal metadata HTML comments so they don't pollute embeddings or LLM context.
 */
export function stripMetadataComments(text) {
  if (!text || typeof text !== 'string') return '';
  return text.replace(META_COMMENT_REGEX, '').trim();
}

function estimateTokens(text) {
  return Math.ceil((text || '').length / 4);
}

function isTableSeparatorLine(line) {
  const t = (line || '').trim();
  return /^\|?[\s:]*-{2,}[\s:]*(?:\|[\s:]*-{2,}[\s:]*)+\|?$/.test(t);
}

function isTableRowLine(line) {
  const t = (line || '').trim();
  return t.startsWith('|') && t.includes('|', 1);
}

/**
 * Splits a Markdown table into smaller chunks while repeating the 2-line header on every chunk.
 */
function splitTableBlock(lines, maxChars) {
  if (lines.length <= 2) return [lines.join('\n')];
  const headerLines = [lines[0], lines[1]];
  const headerText = headerLines.join('\n');
  const dataLines = lines.slice(2);
  const parts = [];
  let cur = headerText;

  for (const row of dataLines) {
    const candidate = `${cur}\n${row}`;
    if (candidate.length <= maxChars || cur === headerText) {
      cur = candidate;
    } else {
      parts.push(cur);
      cur = `${headerText}\n${row}`;
    }
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

/**
 * Splits an oversized paragraph cleanly on sentence boundaries, then word boundaries if needed.
 */
function splitLongParagraph(text, maxChars) {
  const cleaned = text.trim();
  if (cleaned.length <= maxChars) return [cleaned];

  // Keep abbreviations simple and split on end-of-sentence punctuation followed by whitespace
  const sentences = cleaned.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(\[])/);
  const parts = [];
  let cur = '';

  for (const sent of sentences) {
    if (!sent.trim()) continue;
    if (!cur) {
      if (sent.length <= maxChars) {
        cur = sent;
      } else {
        // Hard fallback on line/word boundary
        let remaining = sent;
        while (remaining.length > maxChars) {
          let cut = remaining.lastIndexOf('\n', maxChars);
          if (cut < maxChars * 0.4) cut = remaining.lastIndexOf(' ', maxChars);
          if (cut < maxChars * 0.4) cut = maxChars;
          parts.push(remaining.slice(0, cut).trim());
          remaining = remaining.slice(cut).trim();
        }
        cur = remaining;
      }
      continue;
    }

    if ((cur + ' ' + sent).length <= maxChars) {
      cur += ' ' + sent;
    } else {
      parts.push(cur);
      cur = sent.length <= maxChars ? sent : sent.slice(0, maxChars).trim();
      if (sent.length > maxChars) {
        let remaining = sent.slice(maxChars).trim();
        while (remaining.length > maxChars) {
          let cut = remaining.lastIndexOf(' ', maxChars);
          if (cut < maxChars * 0.4) cut = maxChars;
          parts.push(remaining.slice(0, cut).trim());
          remaining = remaining.slice(cut).trim();
        }
        cur = remaining;
      }
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/**
 * Extracts a trailing overlap snippet ending cleanly on a paragraph/sentence/word boundary.
 */
function computeOverlapTail(text, overlapChars) {
  if (!text || overlapChars <= 0 || text.length <= overlapChars) return '';
  const start = Math.max(0, text.length - overlapChars);
  let slice = text.slice(start);
  const paraBreak = slice.indexOf('\n\n');
  if (paraBreak !== -1 && paraBreak < slice.length - 40) {
    slice = slice.slice(paraBreak + 2);
  } else {
    const lineBreak = slice.indexOf('\n');
    if (lineBreak !== -1 && lineBreak < slice.length - 40) {
      slice = slice.slice(lineBreak + 1);
    } else {
      const spaceIdx = slice.indexOf(' ');
      if (spaceIdx !== -1 && spaceIdx < slice.length - 20) {
        slice = slice.slice(spaceIdx + 1);
      }
    }
  }
  return slice.trim();
}

/**
 * Groups consecutive raw lines into semantic blocks: heading, table, or paragraph.
 */
function parseSemanticBlocks(text) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Metadata comment marker (tracks page/section transitions)
    if (/^<!--\s*FILE:/i.test(trimmed)) {
      const meta = parseFileMetadataComment(trimmed);
      if (meta) {
        blocks.push({ kind: 'meta', meta });
      }
      i++;
      continue;
    }

    // Markdown heading
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({
        kind: 'heading',
        level: headingMatch[1].length,
        raw: trimmed,
        label: headingMatch[2].trim()
      });
      i++;
      continue;
    }

    // Markdown table (header + separator + rows)
    if (isTableRowLine(trimmed) && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const tableLines = [rawLine.trimEnd(), lines[i + 1].trimEnd()];
      i += 2;
      while (i < lines.length && isTableRowLine(lines[i])) {
        tableLines.push(lines[i].trimEnd());
        i++;
      }
      blocks.push({ kind: 'table', lines: tableLines });
      continue;
    }

    // Regular paragraph / list block until blank line, heading, table, or meta comment
    const paraLines = [rawLine.trimEnd()];
    i++;
    while (i < lines.length) {
      const next = lines[i];
      const nextTrim = next.trim();
      if (!nextTrim) break;
      if (/^<!--\s*FILE:/i.test(nextTrim)) break;
      if (/^#{1,6}\s+/.test(nextTrim)) break;
      if (isTableRowLine(nextTrim) && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) break;
      paraLines.push(next.trimEnd());
      i++;
    }
    blocks.push({ kind: 'paragraph', text: paraLines.join('\n').trim() });
  }

  return blocks;
}

/**
 * Structure-aware Markdown chunker targeting 450-600 tokens (~1800-2400 chars) with ~15% overlap.
 * Preserves heading hierarchy, repeats Markdown table headers across splits, and strips metadata comments.
 */
export function structureAwareChunkMarkdown(markdown, options = {}) {
  const targetChars = options.targetChars ?? 2050;
  const maxChars = options.maxChars ?? 2400;
  const overlapChars = options.overlapChars ?? 320;
  const fallbackFilePath = options.filePath || '';
  const fallbackFileName = options.fileName || (fallbackFilePath ? path.basename(fallbackFilePath) : '');

  if (!markdown || typeof markdown !== 'string' || !markdown.trim()) {
    return [];
  }

  const blocks = parseSemanticBlocks(markdown);
  const chunks = [];
  const headingStack = [];

  let currentFilePath = fallbackFilePath;
  let currentFileName = fallbackFileName;
  let currentSectionOrPage = '';
  let buffer = '';
  let bufferHeading = '';
  let bufferPage = '';
  let bufferFilePath = currentFilePath;
  let bufferFileName = currentFileName;

  const getHeadingPath = () => headingStack.map((h) => h.label).join(' > ');

  const flush = (addOverlap = false) => {
    const clean = stripMetadataComments(buffer);
    if (!clean) {
      buffer = '';
      return;
    }
    const sectionOrPage = bufferPage || bufferHeading || currentSectionOrPage || '';
    chunks.push({
      heading: bufferHeading,
      sectionOrPage,
      fileName: bufferFileName || currentFileName,
      filePath: bufferFilePath || currentFilePath,
      text: clean,
      tokenCount: estimateTokens(clean),
      ordinal: chunks.length
    });
    if (addOverlap && overlapChars > 0) {
      buffer = computeOverlapTail(clean, overlapChars);
    } else {
      buffer = '';
    }
  };

  const pushUnit = (unitText, forceNoOverlapOnFlush = false) => {
    const cleanUnit = stripMetadataComments(unitText);
    if (!cleanUnit) return;

    if (!buffer) {
      bufferHeading = getHeadingPath();
      bufferPage = currentSectionOrPage;
      bufferFilePath = currentFilePath;
      bufferFileName = currentFileName;
      buffer = cleanUnit;
      return;
    }

    const candidate = `${buffer}\n\n${cleanUnit}`;
    if (candidate.length <= maxChars) {
      buffer = candidate;
      if (buffer.length >= targetChars && cleanUnit.length > 180) {
        flush(!forceNoOverlapOnFlush);
        bufferHeading = getHeadingPath();
        bufferPage = currentSectionOrPage;
        bufferFilePath = currentFilePath;
        bufferFileName = currentFileName;
      }
      return;
    }

    flush(!forceNoOverlapOnFlush);
    bufferHeading = getHeadingPath();
    bufferPage = currentSectionOrPage;
    bufferFilePath = currentFilePath;
    bufferFileName = currentFileName;

    if (buffer && `${buffer}\n\n${cleanUnit}`.length <= maxChars) {
      buffer = `${buffer}\n\n${cleanUnit}`;
    } else {
      buffer = cleanUnit;
    }
  };

  for (const block of blocks) {
    if (block.kind === 'meta') {
      const nextPage = block.meta.sectionOrPage || '';
      const pageChanged = nextPage && currentSectionOrPage && nextPage !== currentSectionOrPage;
      if (pageChanged && buffer.length >= Math.min(400, targetChars * 0.35)) {
        flush(false);
      }
      if (block.meta.filePath) {
        currentFilePath = block.meta.filePath;
        currentFileName = block.meta.fileName || path.basename(block.meta.filePath);
      }
      if (nextPage) {
        currentSectionOrPage = nextPage;
      }
      if (!buffer) {
        bufferPage = currentSectionOrPage;
        bufferFilePath = currentFilePath;
        bufferFileName = currentFileName;
      }
      continue;
    }

    if (block.kind === 'heading') {
      // Flush at top-level or sizeable section boundary so each section stays focused
      if (buffer && (block.level <= 2 && buffer.length >= targetChars * 0.45)) {
        flush(false);
      }
      while (headingStack.length > 0 && headingStack[headingStack.length - 1].level >= block.level) {
        headingStack.pop();
      }
      headingStack.push({ level: block.level, label: block.label });
      const newHeadingPath = getHeadingPath();
      if (!buffer) {
        bufferHeading = newHeadingPath;
        bufferPage = currentSectionOrPage;
        bufferFilePath = currentFilePath;
        bufferFileName = currentFileName;
        buffer = block.raw;
      } else if (`${buffer}\n\n${block.raw}`.length <= maxChars) {
        bufferHeading = bufferHeading || newHeadingPath;
        buffer = `${buffer}\n\n${block.raw}`;
      } else {
        flush(false);
        bufferHeading = newHeadingPath;
        bufferPage = currentSectionOrPage;
        bufferFilePath = currentFilePath;
        bufferFileName = currentFileName;
        buffer = block.raw;
      }
      continue;
    }

    if (block.kind === 'table') {
      const tableParts = splitTableBlock(block.lines, maxChars);
      for (let t = 0; t < tableParts.length; t++) {
        if (t > 0 && buffer) {
          flush(false);
          bufferHeading = getHeadingPath();
          bufferPage = currentSectionOrPage;
          bufferFilePath = currentFilePath;
          bufferFileName = currentFileName;
        }
        pushUnit(tableParts[t], t < tableParts.length - 1);
      }
      continue;
    }

    if (block.kind === 'paragraph') {
      const parts = splitLongParagraph(block.text, maxChars);
      for (const part of parts) {
        pushUnit(part, false);
      }
    }
  }

  flush(false);

  if (chunks.length === 0) {
    const clean = stripMetadataComments(markdown).slice(0, maxChars);
    if (clean) {
      return [
        {
          heading: '',
          sectionOrPage: currentSectionOrPage,
          fileName: currentFileName,
          filePath: currentFilePath,
          text: clean,
          tokenCount: estimateTokens(clean),
          ordinal: 0
        }
      ];
    }
  }

  return chunks;
}
