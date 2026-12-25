import type { ReactNode } from 'react';

export interface InlineCitationItem {
  tag: string;
  relPath: string;
  fileName: string;
  sectionOrPage?: string | null;
  text?: string;
}

export type CitationTarget = string | { path: string; excerpt?: string };

/** Render text only. Never interpret returned text as HTML or filesystem links. */
export function sourceName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() || 'Source';
}

export function isSearchResponse(text: string): boolean {
  return (
    text.startsWith('[GhostBrain Fast Search Results - Vault Search]') ||
    text.startsWith('No indexed document chunks matched this query.')
  );
}

export function readableMessage(text: string, paths: string[] = []): string {
  let result = text;
  if (isSearchResponse(text)) {
    result = result.replace('[GhostBrain Fast Search Results - Vault Search]\n', '');
    result = result
      .replace(/^.*<!--\s*FILE:.*$/gm, '')
      .replace(/^\s*PAGE:\s*\d+\s*(?:-->)?\s*$/gm, '');
    result = result.replace(
      /(\[S\d+\]) \*\*([^*]+)\*\*/g,
      (_, tag, path) => `${tag} ${sourceName(path)}`
    );
    for (const path of paths.filter(Boolean)) {
      result = result.split(path).join(sourceName(path));
    }
  }
  return result;
}

function findCitationByTag(
  tag: string,
  citations: InlineCitationItem[],
  paths: string[]
): { path: string; fileName: string; excerpt?: string; label: string } | null {
  const normalized = tag.toUpperCase();
  const matched = citations.find((c) => c.tag.toUpperCase() === normalized);
  if (matched) {
    return {
      path: matched.relPath,
      fileName: matched.fileName || sourceName(matched.relPath),
      excerpt: matched.text,
      label: matched.tag
    };
  }
  const numMatch = /^\[S(\d+)\]$/i.exec(tag);
  if (numMatch) {
    const idx = Number(numMatch[1]) - 1;
    if (idx >= 0 && idx < citations.length) {
      const c = citations[idx];
      return {
        path: c.relPath,
        fileName: c.fileName || sourceName(c.relPath),
        excerpt: c.text,
        label: `[S${idx + 1}]`
      };
    }
    if (idx >= 0 && idx < paths.length && paths[idx]) {
      return {
        path: paths[idx],
        fileName: sourceName(paths[idx]),
        label: `[S${idx + 1}]`
      };
    }
  }
  return null;
}

function renderInline(
  text: string,
  keyPrefix: string,
  citations: InlineCitationItem[],
  paths: string[],
  onCitationClick?: (citation: CitationTarget) => void
): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Tokenize inline code, bold, italic, and [S1]..[S9] citations safely without HTML parsing.
  const tokenRegex =
    /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\[S[1-9]\d*\]|\*(?!\s)[^*\n]+?(?<!\s)\*|(?<![\w\\])_(?!\s)[^_\n]+?(?<!\s)_(?![\w]))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIndex = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIndex++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key} className="gb-md-code">
          {token.slice(1, -1)}
        </code>
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      nodes.push(
        <strong key={key}>
          {renderInline(token.slice(2, -2), key, citations, paths, onCitationClick)}
        </strong>
      );
    } else if (/^\[S[1-9]\d*\]$/i.test(token)) {
      const target = findCitationByTag(token, citations, paths);
      if (target && onCitationClick) {
        nodes.push(
          <button
            key={key}
            type="button"
            className="gb-inline-cite"
            data-purpose="inline-citation-pill"
            data-citation-tag={target.label}
            title={`Open ${target.fileName}`}
            onClick={() =>
              onCitationClick({ path: target.path, excerpt: target.excerpt })
            }
          >
            {target.label}
          </button>
        );
      } else {
        nodes.push(token);
      }
    } else if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      nodes.push(
        <em key={key}>
          {renderInline(token.slice(1, -1), key, citations, paths, onCitationClick)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line);
}

function renderMarkdownBlock(
  chunk: string,
  blockKey: string,
  citations: InlineCitationItem[],
  paths: string[],
  onCitationClick?: (citation: CitationTarget) => void
): ReactNode[] {
  const lines = chunk.replace(/\r\n/g, '\n').split('\n');
  const elements: ReactNode[] = [];
  let i = 0;
  let elKey = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines between block elements
    if (!line.trim()) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      elements.push(<hr key={`${blockKey}-hr-${elKey++}`} className="gb-md-hr" />);
      i++;
      continue;
    }

    // Heading (# to ######)
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInline(
        headingMatch[2].trim(),
        `${blockKey}-h-${elKey}`,
        citations,
        paths,
        onCitationClick
      );
      const className = `gb-md-heading gb-md-h${level}`;
      if (level === 1) elements.push(<h1 key={`${blockKey}-h-${elKey++}`} className={className}>{content}</h1>);
      else if (level === 2) elements.push(<h2 key={`${blockKey}-h-${elKey++}`} className={className}>{content}</h2>);
      else if (level === 3) elements.push(<h3 key={`${blockKey}-h-${elKey++}`} className={className}>{content}</h3>);
      else if (level === 4) elements.push(<h4 key={`${blockKey}-h-${elKey++}`} className={className}>{content}</h4>);
      else if (level === 5) elements.push(<h5 key={`${blockKey}-h-${elKey++}`} className={className}>{content}</h5>);
      else elements.push(<h6 key={`${blockKey}-h-${elKey++}`} className={className}>{content}</h6>);
      i++;
      continue;
    }

    // Simple Markdown table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headerCells = splitTableRow(line);
      const bodyRows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        bodyRows.push(splitTableRow(lines[i]));
        i++;
      }
      const tblKey = `${blockKey}-tbl-${elKey++}`;
      elements.push(
        <div key={tblKey} className="gb-md-table-wrap">
          <table className="gb-md-table">
            <thead>
              <tr>
                {headerCells.map((cell, cIdx) => (
                  <th key={`${tblKey}-th-${cIdx}`}>
                    {renderInline(cell, `${tblKey}-th-${cIdx}`, citations, paths, onCitationClick)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((row, rIdx) => (
                <tr key={`${tblKey}-tr-${rIdx}`}>
                  {headerCells.map((_, cIdx) => (
                    <td key={`${tblKey}-td-${rIdx}-${cIdx}`}>
                      {renderInline(
                        row[cIdx] ?? '',
                        `${tblKey}-td-${rIdx}-${cIdx}`,
                        citations,
                        paths,
                        onCitationClick
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      const qKey = `${blockKey}-q-${elKey++}`;
      elements.push(
        <blockquote key={qKey} className="gb-md-blockquote">
          {quoteLines.map((ql, qIdx) => (
            <p key={`${qKey}-${qIdx}`}>
              {renderInline(ql, `${qKey}-${qIdx}`, citations, paths, onCitationClick)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''));
        i++;
      }
      const listKey = `${blockKey}-ul-${elKey++}`;
      elements.push(
        <ul key={listKey} className="gb-md-list gb-md-ul">
          {items.map((item, idx) => (
            <li key={`${listKey}-${idx}`}>
              {renderInline(item, `${listKey}-${idx}`, citations, paths, onCitationClick)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i++;
      }
      const listKey = `${blockKey}-ol-${elKey++}`;
      elements.push(
        <ol key={listKey} className="gb-md-list gb-md-ol">
          {items.map((item, idx) => (
            <li key={`${listKey}-${idx}`}>
              {renderInline(item, `${listKey}-${idx}`, citations, paths, onCitationClick)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (preserve soft line breaks inside a paragraph)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    const pKey = `${blockKey}-p-${elKey++}`;
    elements.push(
      <p key={pKey} className="gb-md-p">
        {paraLines.map((pl, idx) => (
          <span key={`${pKey}-${idx}`}>
            {idx > 0 && <br />}
            {renderInline(pl, `${pKey}-${idx}`, citations, paths, onCitationClick)}
          </span>
        ))}
      </p>
    );
  }

  return elements;
}

export function MessageContent({
  text,
  paths = [],
  citations = [],
  onCitationClick
}: {
  text: string;
  paths?: string[];
  citations?: InlineCitationItem[];
  onCitationClick?: (citation: CitationTarget) => void;
}) {
  const readable = readableMessage(text, paths);
  const blocks = readable.split(/(```[\s\S]*?(?:```|$))/g);

  return (
    <div className="gb-message-content">
      {blocks.map((block, index) => {
        if (block.startsWith('```')) {
          const langMatch = /^```([^\n`]*)\n?/.exec(block);
          const lang = langMatch?.[1]?.trim() || '';
          const code = block.replace(/^```[^\n]*\n?/, '').replace(/```$/, '');
          return (
            <div key={`code-${index}`} className="gb-md-codeblock">
              {lang && <span className="gb-md-codeblock-lang">{lang}</span>}
              <pre>
                <code>{code}</code>
              </pre>
            </div>
          );
        }
        return (
          <div key={`blk-${index}`} className="gb-md-flow">
            {renderMarkdownBlock(block, `blk-${index}`, citations, paths, onCitationClick)}
          </div>
        );
      })}
    </div>
  );
}
