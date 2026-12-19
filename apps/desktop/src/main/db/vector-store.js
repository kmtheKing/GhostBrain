import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { computeBlake3Hex, computeFileBlake3 } from '@ghostbrain/core';
import { structureAwareChunkMarkdown } from '../rag/chunker.js';

/**
 * Hybrid SQLite Engine (db/vector-store.js)
 * Combines:
 * 1. Normalized Markdown storage (documents table with mtime incremental check)
 * 2. SQLite FTS5 full-text keyword indexing (fts_chunks)
 * 3. 256-dim Float32Array BLOB vectors (vector_embeddings)
 * 4. Reciprocal Rank Fusion (RRF) search (<50ms) with Adaptive RAG Fallback Ladder (hybrid vs fts_only)
 */

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'what', 'where', 'when', 'how', 'why', 'who', 'whom', 'whose', 'which',
  'can', 'could', 'would', 'should', 'will', 'shall', 'may', 'might', 'must', 'you', 'your', 'yours', 'are', 'was',
  'were', 'been', 'being', 'have', 'has', 'had', 'having', 'does', 'did', 'doing', 'from', 'into', 'unto', 'upon',
  'about', 'above', 'below', 'under', 'over', 'between', 'among', 'through', 'during', 'before', 'after', 'since',
  'until', 'while', 'because', 'although', 'though', 'unless', 'some', 'any', 'more', 'most', 'other', 'such', 'only',
  'own', 'same', 'than', 'too', 'very', 'just', 'now', 'here', 'there', 'then', 'also', 'well', 'please', 'tell'
]);

export function isIgnoredWorkspacePath(filePath) {
  if (!filePath || typeof filePath !== 'string') return false;
  const norm = filePath.replace(/\\/g, '/').toLowerCase();
  if (norm.endsWith('.bak') || norm.endsWith('.ghost.md')) return true;
  const ignoredSegments = [
    '/node_modules/',
    '/vendor/',
    '/.git/',
    '/dist/',
    '/build/',
    '/out/',
    '/storage/framework/',
    '/bootstrap/cache/',
    '/__pycache__/',
    '/.venv/',
    '/venv/'
  ];
  return ignoredSegments.some((seg) => norm.includes(seg));
}

export class VectorStore {
  constructor(dbOrPath) {
    if (typeof dbOrPath === 'string') {
      this.dbPath = dbOrPath;
      if (dbOrPath !== ':memory:') {
        fs.mkdirSync(path.dirname(dbOrPath), { recursive: true });
      }
      this.db = new Database(dbOrPath);
    } else {
      this.db = dbOrPath;
      this.dbPath = dbOrPath?.name || 'database';
    }
    try {
      this.db.pragma('journal_mode = WAL');
      this.db.pragma('synchronous = NORMAL');
    } catch {}
    this.initSchema();
  }

  initSchema() {
    this.db.transaction(() => {
      this.db.exec('DROP TRIGGER IF EXISTS chunks_ai; DROP TRIGGER IF EXISTS chunks_ad;');
    })();
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        path TEXT UNIQUE,
        mtime INTEGER,
        hash TEXT,
        title TEXT,
        type TEXT,
        raw_markdown TEXT,
        indexed_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS vector_embeddings (
        chunk_id INTEGER PRIMARY KEY AUTOINCREMENT,
        doc_path TEXT NOT NULL,
        heading_path TEXT,
        file_name TEXT,
        section_or_page TEXT,
        ordinal INTEGER DEFAULT 0,
        text TEXT NOT NULL,
        embedding BLOB NOT NULL,
        dim INTEGER NOT NULL DEFAULT 256,
        created_at INTEGER NOT NULL
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS fts_chunks USING fts5(
        chunk_id UNINDEXED,
        doc_path,
        heading_path,
        text,
        tokenize='porter unicode61 remove_diacritics 2'
      );

      CREATE INDEX IF NOT EXISTS idx_vec_doc_path ON vector_embeddings(doc_path);

      CREATE TABLE IF NOT EXISTS watched_folders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        abs_path TEXT UNIQUE NOT NULL,
        label TEXT,
        is_enabled INTEGER DEFAULT 1,
        created_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS chunks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        document_id INTEGER,
        folder_id INTEGER,
        heading_path TEXT,
        text TEXT
      );

      CREATE TABLE IF NOT EXISTS user_memory_nodes (
        id INTEGER PRIMARY KEY,
        fact TEXT,
        confidence REAL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS schema_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);

    const documentColumns = {
      folder_id: 'INTEGER', path: 'TEXT', mtime: 'INTEGER', hash: 'TEXT', title: 'TEXT', type: 'TEXT',
      raw_markdown: 'TEXT', status: "TEXT DEFAULT 'indexed'", indexed_at: 'INTEGER', rel_path: 'TEXT',
      content_hash: 'BLOB', mime: 'TEXT', size_bytes: 'INTEGER', mtime_ms: 'INTEGER', parser: 'TEXT'
    };
    const existingDocuments = new Set(this.db.pragma('table_info(documents)').map(column => column.name));
    for (const [name, definition] of Object.entries(documentColumns)) {
      if (!existingDocuments.has(name)) this.db.exec(`ALTER TABLE documents ADD COLUMN ${name} ${definition}`);
    }
    const chunkColumns = { ordinal: 'INTEGER', chunk_hash: 'BLOB', token_count: 'INTEGER', char_start: 'INTEGER', char_end: 'INTEGER' };
    const existingChunks = new Set(this.db.pragma('table_info(chunks)').map(column => column.name));
    for (const [name, definition] of Object.entries(chunkColumns)) {
      if (!existingChunks.has(name)) this.db.exec(`ALTER TABLE chunks ADD COLUMN ${name} ${definition}`);
    }
    const vecColumns = { file_name: 'TEXT', section_or_page: 'TEXT', ordinal: 'INTEGER DEFAULT 0' };
    const existingVec = new Set(this.db.pragma('table_info(vector_embeddings)').map(column => column.name));
    for (const [name, definition] of Object.entries(vecColumns)) {
      if (!existingVec.has(name)) this.db.exec(`ALTER TABLE vector_embeddings ADD COLUMN ${name} ${definition}`);
    }

    this.purgeIgnoredPaths();
  }

  getWatchedFolders() {
    try {
      const rows = this.db.prepare('SELECT id, abs_path, label, is_enabled, created_at FROM watched_folders WHERE is_enabled = 1 ORDER BY id ASC').all();
      return rows.map((r) => r.abs_path);
    } catch {
      return [];
    }
  }

  getActiveLicenseTier() {
    try {
      const tierRow = this.db.prepare("SELECT value FROM schema_meta WHERE key = 'license_tier'").get();
      const expRow = this.db.prepare("SELECT value FROM schema_meta WHERE key = 'license_exp'").get();
      const tier = String(tierRow?.value || '').trim().toUpperCase();
      const expMs = Number(expRow?.value || 0);
      if ((tier === 'PERSONAL' || tier === 'CLOUD_PLUS' || tier === 'CLOUD+' || tier === 'CLINIC') && expMs > Date.now()) {
        return tier === 'CLOUD+' ? 'CLOUD_PLUS' : tier;
      }
    } catch {}
    return 'FREE_STARTER';
  }

  assertCanAddWatchedFolder(targetPath) {
    const tier = this.getActiveLicenseTier();
    if (tier === 'FREE_STARTER') {
      const watched = this.getWatchedFolders();
      if (targetPath) {
        const normTarget = path.resolve(targetPath).replace(/\\/g, '/').toLowerCase();
        const alreadyExists = watched.some(
          (f) => path.resolve(f).replace(/\\/g, '/').toLowerCase() === normTarget
        );
        if (alreadyExists) return;
      }
      if (watched.length >= 1) {
        throw new Error(
          'Free Starter tier is limited to 1 watched folder. Please upgrade your license to add more.'
        );
      }
    }
  }

  addWatchedFolder(absPath, label) {
    const targetPath = path.resolve(absPath).replace(/[\/\\]+$/, '');
    this.assertCanAddWatchedFolder(targetPath);
    const folderLabel = label || path.basename(targetPath) || targetPath;
    const now = Date.now();
    this.db.prepare(
      'INSERT INTO watched_folders (abs_path, label, is_enabled, created_at) VALUES (?, ?, 1, ?) ON CONFLICT(abs_path) DO UPDATE SET is_enabled = 1, label = excluded.label'
    ).run(targetPath, folderLabel, now);
    return this.db.prepare('SELECT id, abs_path, label, is_enabled, created_at FROM watched_folders WHERE abs_path = ?').get(targetPath);
  }

  /**
   * Automatically removes third-party dependency pollution (vendor/, node_modules/, .bak, .ghost.md)
   */
  purgeIgnoredPaths() {
    try {
      const patterns = [
        '%\\vendor\\%', '%/vendor/%',
        '%\\node_modules\\%', '%/node_modules/%',
        '%.bak', '%.ghost.md'
      ];
      this.db.transaction(() => {
        for (const pat of patterns) {
          this.db.prepare('DELETE FROM vector_embeddings WHERE LOWER(doc_path) LIKE ?').run(pat);
          this.db.prepare('DELETE FROM fts_chunks WHERE LOWER(doc_path) LIKE ?').run(pat);
          this.db.prepare('DELETE FROM chunks WHERE document_id IN (SELECT id FROM documents WHERE LOWER(path) LIKE ?)').run(pat);
          this.db.prepare('DELETE FROM documents WHERE LOWER(path) LIKE ?').run(pat);
        }
      })();
    } catch {}
  }

  /**
   * Position-invariant 256-dim signed FNV-1a feature hashing vector (L2-normalized).
   * Identical sentences at different document offsets map to identical vectors.
   */
  generate256Embedding(text) {
    const dim = 256;
    const vec = new Float32Array(dim);
    const normalized = String(text || '')
      .toLowerCase()
      .replace(/[^\w\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!normalized) return Buffer.from(vec.buffer);

    const addFeature = (feature, weight) => {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < feature.length; i++) {
        h ^= feature.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      const slot = (h >>> 1) & (dim - 1);
      const sign = (h & 1) === 0 ? 1 : -1;
      vec[slot] += sign * weight;
    };

    const words = normalized
      .split(' ')
      .filter((w) => w.length >= 2 && !STOPWORDS.has(w));

    const terms = words.length > 0 ? words : normalized.split(' ').filter(Boolean);

    // Unigrams (2.0), stems (1.4), bigrams (2.4)
    for (let i = 0; i < terms.length; i++) {
      const w = terms[i];
      addFeature(`u:${w}`, 2.0);
      if (w.length >= 5) {
        addFeature(`s:${w.slice(0, 5)}`, 1.4);
      }
      if (i + 1 < terms.length) {
        addFeature(`b:${w}_${terms[i + 1]}`, 2.4);
      }
    }

    // Position-invariant character 4-grams (0.65) capped for speed on long chunks
    const compact = terms.slice(0, 120).join(' ');
    const maxNgrams = Math.min(compact.length - 4, 480);
    for (let i = 0; i <= maxNgrams; i++) {
      const gram = compact.slice(i, i + 4);
      if (gram.trim().length >= 3) {
        addFeature(`g:${gram}`, 0.65);
      }
    }

    let norm = 0;
    for (let i = 0; i < dim; i++) {
      norm += vec[i] * vec[i];
    }
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < dim; i++) {
        vec[i] = vec[i] / norm;
      }
    }

    return Buffer.from(vec.buffer);
  }

  cosineSimilarity(bufA, bufB) {
    const fA = new Float32Array(bufA.buffer, bufA.byteOffset, bufA.byteLength / 4);
    const fB = new Float32Array(bufB.buffer, bufB.byteOffset, bufB.byteLength / 4);
    let dot = 0;
    for (let i = 0; i < 256; i++) {
      dot += fA[i] * fB[i];
    }
    return dot;
  }

  chunkMarkdown(markdown, maxTokens = 520, options = {}) {
    const targetChars = options.targetChars ?? Math.min(2050, Math.max(800, maxTokens * 4));
    const maxChars = options.maxChars ?? Math.max(targetChars + 350, 2400);
    const overlapChars = options.overlapChars ?? Math.round(targetChars * 0.15);
    const chunks = structureAwareChunkMarkdown(markdown, {
      targetChars,
      maxChars,
      overlapChars,
      filePath: options.filePath || '',
      fileName: options.fileName || ''
    });
    return chunks.length > 0 ? chunks : [{ heading: '', sectionOrPage: '', fileName: options.fileName || '', filePath: options.filePath || '', text: String(markdown || '').slice(0, 2000), tokenCount: 0, ordinal: 0 }];
  }

  canSkipByMtime(filePath) {
    try {
      const stats = fs.statSync(filePath);
      const mtime = Math.round(stats.mtimeMs);
      const existing = this.db.prepare('SELECT mtime FROM documents WHERE path = ? AND EXISTS (SELECT 1 FROM vector_embeddings WHERE doc_path = documents.path)').get(filePath);
      return Boolean(existing && existing.mtime === mtime);
    } catch {
      return false;
    }
  }

  async indexDocument(filePath, markdown, title, type) {
    if (isIgnoredWorkspacePath(filePath)) {
      return { skipped: true, path: filePath, reason: 'ignored-path' };
    }

    const stats = fs.statSync(filePath);
    const mtime = Math.round(stats.mtimeMs);
    const hash = computeBlake3Hex(markdown);

    const existing = this.db.prepare('SELECT id, mtime, hash FROM documents WHERE path = ? AND EXISTS (SELECT 1 FROM vector_embeddings WHERE doc_path = documents.path)').get(filePath);

    if (existing && existing.mtime === mtime) {
      return { skipped: true, path: filePath, reason: 'mtime-match' };
    }

    if (existing && existing.hash === hash) {
      this.db.prepare('UPDATE documents SET mtime = ?, mtime_ms = ? WHERE id = ?').run(mtime, mtime, existing.id);
      return { skipped: true, path: filePath, reason: 'content-identical' };
    }

    let folderId = null;
    let folderRoot = null;
    try {
      const normFile = path.resolve(filePath).toLowerCase().replace(/\\/g, '/');
      const folders = this.db.prepare('SELECT id, abs_path FROM watched_folders WHERE is_enabled = 1 ORDER BY LENGTH(abs_path) DESC').all();
      for (const f of folders) {
        const normFolder = path.resolve(f.abs_path).toLowerCase().replace(/\\/g, '/');
        if (normFile === normFolder || normFile.startsWith(normFolder + '/')) {
          folderId = f.id;
          folderRoot = f.abs_path;
          break;
        }
      }
    } catch {}

    const rawHash = await computeFileBlake3(filePath);
    const relPath = folderRoot ? path.relative(folderRoot, filePath).replace(/\\/g, '/') : path.basename(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mime = ({ '.md': 'text/markdown', '.txt': 'text/plain', '.pdf': 'application/pdf', '.json': 'application/json',
      '.html': 'text/html', '.csv': 'text/csv', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })[ext] || 'application/octet-stream';
    const clearDocument = () => {
      this.db.prepare('DELETE FROM chunks WHERE document_id IN (SELECT id FROM documents WHERE path = ? OR (folder_id = ? AND rel_path = ?))').run(filePath, folderId, relPath);
      this.db.prepare('DELETE FROM documents WHERE path = ? OR (folder_id = ? AND rel_path = ?)').run(filePath, folderId, relPath);
    };
    const insertDocument = () => this.db.prepare(`
      INSERT INTO documents (folder_id, rel_path, content_hash, mime, size_bytes, mtime_ms, parser,
        path, mtime, hash, title, type, raw_markdown, status, indexed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'indexed', ?)
    `).run(folderId, relPath, Buffer.from(rawHash.hash), mime, rawHash.sizeBytes, rawHash.mtimeMs,
      `ghostbrain-translator:${type || ext.slice(1) || 'text'}`, filePath, mtime, hash,
      title || path.basename(filePath), type || ext.slice(1) || 'text', markdown, Date.now());
    const insertChunkRows = (docId, chunks) => {
      const insert = this.db.prepare(`INSERT INTO chunks
        (document_id, folder_id, ordinal, chunk_hash, heading_path, text, token_count, char_start, char_end)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      let offset = 0;
      for (const [ordinal, chunk] of chunks.entries()) {
        insert.run(docId, folderId, ordinal, Buffer.from(computeBlake3Hex(chunk.text), 'hex'),
          chunk.heading, chunk.text, Math.ceil(chunk.text.length / 4), offset, offset + chunk.text.length);
        offset += chunk.text.length;
      }
    };

    const fileName = path.basename(filePath);
    const hashMatch = this.db.prepare('SELECT id, path FROM documents WHERE hash = ? AND path != ? AND EXISTS (SELECT 1 FROM vector_embeddings WHERE doc_path = documents.path) LIMIT 1').get(hash, filePath);
    if (hashMatch) {
      const tx = this.db.transaction(() => {
        clearDocument();
        this.db.prepare('DELETE FROM vector_embeddings WHERE doc_path = ?').run(filePath);
        this.db.prepare('DELETE FROM fts_chunks WHERE doc_path = ?').run(filePath);

        const docInfo = insertDocument();
        insertChunkRows(Number(docInfo.lastInsertRowid), this.chunkMarkdown(markdown, 520, { filePath, fileName }));

        const existingVectors = this.db.prepare('SELECT heading_path, section_or_page, ordinal, text, embedding FROM vector_embeddings WHERE doc_path = ?').all(hashMatch.path);
        const insertVec = this.db.prepare(`
          INSERT INTO vector_embeddings (doc_path, heading_path, file_name, section_or_page, ordinal, text, embedding, dim, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 256, ?)
        `);
        const insertFts = this.db.prepare(`
          INSERT INTO fts_chunks (chunk_id, doc_path, heading_path, text)
          VALUES (?, ?, ?, ?)
        `);

        for (const [idx, v] of existingVectors.entries()) {
          const info = insertVec.run(filePath, v.heading_path, fileName, v.section_or_page || v.heading_path || '', v.ordinal ?? idx, v.text, v.embedding, Date.now());
          const chunkId = Number(info.lastInsertRowid);
          insertFts.run(chunkId, filePath, v.heading_path, v.text);
        }
      });
      tx();
      return { skipped: true, path: filePath, reason: 'content-reused-from-rename' };
    }

    const tx = this.db.transaction(() => {
      clearDocument();
      this.db.prepare('DELETE FROM vector_embeddings WHERE doc_path = ?').run(filePath);
      this.db.prepare('DELETE FROM fts_chunks WHERE doc_path = ?').run(filePath);

      const docInfo = insertDocument();
      const docId = Number(docInfo.lastInsertRowid);

      const chunks = this.chunkMarkdown(markdown, 520, { filePath, fileName });
      const insertVec = this.db.prepare(`
        INSERT INTO vector_embeddings (doc_path, heading_path, file_name, section_or_page, ordinal, text, embedding, dim, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 256, ?)
      `);
      const insertFts = this.db.prepare(`
        INSERT INTO fts_chunks (chunk_id, doc_path, heading_path, text)
        VALUES (?, ?, ?, ?)
      `);

      for (const [idx, chunk] of chunks.entries()) {
        const chunkFileName = chunk.fileName || fileName;
        const sectionOrPage = chunk.sectionOrPage || chunk.heading || '';
        const ordinal = chunk.ordinal ?? idx;
        const embedInput = `${chunkFileName} ${chunk.heading || ''} ${chunk.text}`;
        const embeddingBlob = this.generate256Embedding(embedInput);
        const info = insertVec.run(filePath, chunk.heading, chunkFileName, sectionOrPage, ordinal, chunk.text, embeddingBlob, Date.now());
        const chunkId = Number(info.lastInsertRowid);
        insertFts.run(chunkId, filePath, chunk.heading, chunk.text);
      }

      insertChunkRows(docId, chunks);
    });

    tx();
    return { skipped: false, path: filePath };
  }

  /**
   * Computes word-set Jaccard similarity for near-duplicate overlap deduplication.
   */
  _jaccardSimilarity(textA, textB) {
    const setA = new Set(String(textA || '').toLowerCase().replace(/[^\w\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 3));
    const setB = new Set(String(textB || '').toLowerCase().replace(/[^\w\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 3));
    if (setA.size === 0 || setB.size === 0) return 0;
    let intersection = 0;
    for (const w of setA) {
      if (setB.has(w)) intersection++;
    }
    const union = setA.size + setB.size - intersection;
    return union > 0 ? intersection / union : 0;
  }

  _matchesActiveFile(docPath, activeFilePath) {
    if (!docPath || !activeFilePath) return false;
    const normDoc = String(docPath).replace(/\\/g, '/').toLowerCase();
    const normActive = String(activeFilePath).replace(/\\/g, '/').toLowerCase();
    if (normDoc === normActive) return true;
    const activeBase = path.basename(normActive);
    const docBase = path.basename(normDoc);
    return Boolean(activeBase && docBase === activeBase && !normActive.includes('/')) || normDoc.endsWith('/' + normActive);
  }

  /**
   * Reciprocal Rank Fusion (RRF) Hybrid Search (<50ms) with:
   * - Weighted FTS5 BM25 (heading 2.5, doc_path 1.5, text 1.0) + position-invariant vector cosine
   * - Open-File Focus Pinning ({ activeFilePath, scope: 'active_file' | 'all_folders' })
   * - Same-file near-duplicate overlap deduplication (Jaccard > 0.72)
   * - Adaptive RAG Fallback Ladder (ftsOnly)
   */
  search(query, limit = 4, options = {}) {
    const startTime = Date.now();
    const rawClean = (query || '').replace(/['"*]/g, ' ').trim();
    const ftsOnly = Boolean(options.ftsOnly);
    const activeFilePath = options.activeFilePath ? String(options.activeFilePath).trim() : '';
    const scope = options.scope === 'active_file' ? 'active_file' : 'all_folders';
    const hasPin = Boolean(activeFilePath);

    if (!rawClean && !hasPin) {
      return { hits: [], latencyMs: 0, mode: ftsOnly ? 'fts_only' : 'hybrid' };
    }

    // Extract filename candidates (e.g., Northstar_Freelance_SOW.md) and sanitized alphanumeric tokens
    const fileCandidates = (rawClean.match(/[a-zA-Z0-9_.-]+\.[a-zA-Z0-9]{2,5}/g) || []).map((f) => f.toLowerCase());
    const allTokens = rawClean
      .replace(/[^a-zA-Z0-9_]/g, ' ')
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);
    const meaningfulTokens = Array.from(
      new Set(allTokens.filter((t) => (t.length >= 3 || t.toLowerCase() === 'ip') && !STOPWORDS.has(t.toLowerCase())))
    );
    const searchTokens = meaningfulTokens.length > 0 ? meaningfulTokens : Array.from(new Set(allTokens));

    // Fetch metadata lookup map from vector_embeddings so FTS rows carry fileName/sectionOrPage/ordinal
    const metaByChunkId = new Map();
    try {
      const metaRows = this.db.prepare('SELECT chunk_id, file_name, section_or_page, ordinal FROM vector_embeddings').all();
      for (const m of metaRows) {
        metaByChunkId.set(Number(m.chunk_id), m);
      }
    } catch {}

    const rrfMap = new Map();
    const k = 60;

    const ensureEntry = (row, isPinnedFlag = false) => {
      const cid = Number(row.chunk_id);
      if (rrfMap.has(cid)) return rrfMap.get(cid);
      const meta = metaByChunkId.get(cid) || {};
      const docPath = row.doc_path || '';
      const fileName = row.file_name || meta.file_name || (docPath ? path.basename(docPath) : 'document');
      const headingPath = row.heading_path || '';
      const sectionOrPage = row.section_or_page || meta.section_or_page || headingPath || '';
      const hay = `${fileName} ${headingPath} ${row.text || ''}`.toLowerCase();
      const matchedTokenCount = searchTokens.filter((t) => {
        const tl = t.toLowerCase();
        const stem = tl.length >= 5 ? tl.slice(0, 5) : tl;
        return hay.includes(tl) || (stem.length >= 4 && hay.includes(stem));
      }).length;
      const queryTokenCount = searchTokens.length;
      const tokenCoverage = queryTokenCount > 0 ? matchedTokenCount / queryTokenCount : 0;
      const pinned = isPinnedFlag || this._matchesActiveFile(docPath, activeFilePath);

      const entry = {
        chunkId: cid,
        docPath,
        filePath: docPath,
        fileName,
        headingPath,
        sectionOrPage,
        text: row.text || '',
        rrfScore: 0,
        vectorSimilarity: 0,
        matchedTokenCount,
        queryTokenCount,
        tokenCoverage: parseFloat(tokenCoverage.toFixed(4)),
        isPinned: pinned
      };
      rrfMap.set(cid, entry);
      return entry;
    };

    // 0. Open-File Focus Pinning Pre-Load (ensures active file chunks are always considered)
    if (hasPin) {
      try {
        const baseName = path.basename(activeFilePath).toLowerCase();
        const normFull = activeFilePath.replace(/\\/g, '/').toLowerCase();
        const pinRows = this.db.prepare(`
          SELECT chunk_id, doc_path, heading_path, file_name, section_or_page, ordinal, text
          FROM vector_embeddings
          WHERE LOWER(replace(doc_path, CHAR(92), '/')) = ? OR LOWER(file_name) = ? OR LOWER(doc_path) LIKE ?
          ORDER BY ordinal ASC
          LIMIT 20
        `).all(normFull, baseName, `%${baseName}`);
        const pinBoost = scope === 'active_file' ? 0.05 : 0.025;
        for (const row of pinRows) {
          if (isIgnoredWorkspacePath(row.doc_path)) continue;
          const entry = ensureEntry(row, true);
          entry.rrfScore += pinBoost;
        }
      } catch {}
    }

    // 0b. Direct Filename Boost (guarantees explicitly mentioned files rank near #1)
    if (fileCandidates.length > 0) {
      for (const fileCand of fileCandidates) {
        try {
          const pathRows = this.db.prepare(`
            SELECT chunk_id, doc_path, heading_path, text
            FROM fts_chunks
            WHERE LOWER(doc_path) LIKE ?
            LIMIT 10
          `).all(`%${fileCand}%`);
          pathRows.forEach((hit, rank) => {
            if (isIgnoredWorkspacePath(hit.doc_path)) return;
            const entry = ensureEntry(hit);
            entry.rrfScore += 1.5 / (25 + rank + 1);
          });
        } catch {}
      }
    }

    // 1. BM25 keyword hits from FTS5 (text & heading prioritized over raw doc_path)
    let ftsHits = [];
    if (searchTokens.length > 0) {
      const ftsExpr = searchTokens.slice(0, 12).map((t) => `${t}*`).join(' OR ');
      try {
        ftsHits = this.db.prepare(`
          SELECT chunk_id, doc_path, heading_path, text, (bm25(fts_chunks, 1.5, 2.5, 1.0) * -1.0) as score
          FROM fts_chunks
          WHERE fts_chunks MATCH ?
          ORDER BY score DESC
          LIMIT 30
        `).all(ftsExpr);
      } catch {
        try {
          ftsHits = this.db.prepare(`
            SELECT chunk_id, doc_path, heading_path, text, 1.0 as score
            FROM fts_chunks
            WHERE text LIKE ? OR doc_path LIKE ?
            LIMIT 25
          `).all(`%${searchTokens[0]}%`, `%${searchTokens[0]}%`);
        } catch {
          ftsHits = [];
        }
      }
    }

    ftsHits
      .filter((hit) => !isIgnoredWorkspacePath(hit.doc_path))
      .forEach((hit, rank) => {
        const entry = ensureEntry(hit);
        const coverageBonus = 1 + entry.tokenCoverage * 0.65;
        entry.rrfScore += (1.15 / (k + rank + 1)) * coverageBonus;
      });

    // 2. Vector Cosine Similarity (Skipped when ftsOnly is true)
    if (!ftsOnly && rawClean) {
      const qVecBuf = this.generate256Embedding(rawClean);
      const allVecs = this.db.prepare('SELECT chunk_id, doc_path, heading_path, file_name, section_or_page, ordinal, text, embedding FROM vector_embeddings').all();

      const scoredVecs = allVecs
        .filter((row) => !isIgnoredWorkspacePath(row.doc_path))
        .map((row) => ({
          ...row,
          chunk_id: Number(row.chunk_id),
          similarity: this.cosineSimilarity(qVecBuf, row.embedding)
        }))
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 25);

      scoredVecs.forEach((hit, rank) => {
        const entry = ensureEntry(hit);
        entry.vectorSimilarity = parseFloat((hit.similarity || 0).toFixed(4));
        const simWeight = hit.similarity > 0 ? 1.0 : 0.35;
        entry.rrfScore += (1.0 / (k + rank + 1)) * simWeight;
      });
    }

    // 3. Sort candidates (active_file scope strictly places matching pinned chunks ahead of non-pinned chunks)
    const ranked = Array.from(rrfMap.values()).sort((a, b) => {
      if (scope === 'active_file' && hasPin && a.isPinned !== b.isPinned) {
        return a.isPinned ? -1 : 1;
      }
      return b.rrfScore - a.rrfScore;
    });

    // 4. Same-file Jaccard overlap deduplication (> 0.72) before capping at `limit`
    const deduped = [];
    for (const candidate of ranked) {
      const isNearDuplicate = deduped.some(
        (kept) =>
          kept.docPath === candidate.docPath &&
          this._jaccardSimilarity(kept.text, candidate.text) > 0.72
      );
      if (isNearDuplicate) continue;
      deduped.push(candidate);
      if (deduped.length >= limit) break;
    }

    const sortedHits = deduped.map((h, i) => ({
      ...h,
      tag: `[S${i + 1}]`,
      rrfScore: parseFloat(h.rrfScore.toFixed(5))
    }));

    const latencyMs = Date.now() - startTime;
    return {
      hits: sortedHits,
      latencyMs,
      mode: ftsOnly ? 'fts_only' : 'hybrid'
    };
  }

  close() {
    if (this.db) {
      try {
        this.db.close();
      } catch {}
    }
  }
}
