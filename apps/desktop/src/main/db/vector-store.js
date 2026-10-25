import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { computeBlake3Hex, computeFileBlake3 } from '@ghostbrain/core';

/**
 * Hybrid SQLite Engine (db/vector-store.js)
 * Combines:
 * 1. Normalized Markdown storage (documents table with mtime incremental check)
 * 2. SQLite FTS5 full-text keyword indexing (fts_chunks)
 * 3. 256-dim Float32Array BLOB vectors (vector_embeddings)
 * 4. Reciprocal Rank Fusion (RRF) search (<50ms)
 */

export class VectorStore {
  constructor(dbOrPath) {
    if (typeof dbOrPath === 'string') {
      this.dbPath = dbOrPath;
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
    // Migration: the old external-content FTS triggers are incompatible with the
    // authoritative worker-maintained FTS table. They duplicate rowids on INSERT
    // and issue external-content DELETE commands against a regular FTS5 table.
    // The worker transaction below maintains chunks, vectors and FTS together.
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
    `);

    // Add missing compatibility columns explicitly; preserve NOT NULL constraints in legacy databases.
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

  }

  /**
   * Deterministic 256-dimensional hash projection (not learned semantic embeddings)
   * Generates a 256-dim Float32Array vector packed into a binary BLOB (1024 bytes)
   */
  generate256Embedding(text) {
    const dim = 256;
    const vec = new Float32Array(dim);
    const normalized = text.toLowerCase().trim();

    // Word and character n-gram hashing for dense semantic footprint
    for (let i = 0; i < normalized.length; i++) {
      const code = normalized.charCodeAt(i);
      const slot = (code * 31 + i * 17) % dim;
      vec[slot] += Math.sin(code + i);
    }

    const words = normalized.split(/\s+/);
    words.forEach((w, idx) => {
      let hash = 0;
      for (let j = 0; j < w.length; j++) {
        hash = (hash * 33 + w.charCodeAt(j)) >>> 0;
      }
      const slot = (hash + idx) % dim;
      vec[slot] += Math.cos(hash) * 1.5;
    });

    // L2-Normalize vector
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

  /**
   * Structure-Aware Text Chunking (langchainjs recursive pattern)
   */
  chunkMarkdown(markdown, maxTokens = 256) {
    const chunks = [];
    const sections = markdown.split(/\n(?=#+\s)/); // split by headings

    for (const sec of sections) {
      const headingMatch = sec.match(/^(#+\s+[^\n]+)/);
      const heading = headingMatch ? headingMatch[1].trim() : '';
      const text = sec.trim();

      if (!text) continue;

      if (text.length <= maxTokens * 4) {
        chunks.push({ heading, text });
      } else {
        // Subdivide paragraph-wise
        const paragraphs = text.split(/\n\n+/);
        let cur = '';
        for (const p of paragraphs) {
          if ((cur + '\n\n' + p).length <= maxTokens * 4) {
            cur = cur ? cur + '\n\n' + p : p;
          } else {
            if (cur) chunks.push({ heading, text: cur });
            cur = p;
          }
        }
        if (cur) chunks.push({ heading, text: cur });
      }
    }

    return chunks.length > 0 ? chunks : [{ heading: '', text: markdown.slice(0, 1000) }];
  }

  /**
   * Fast pre-check: skip reading/parsing if mtime matches database record
   */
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

  /**
   * Ingest normalized document with mtime check and BLAKE3 content-addressable deduplication
   */
  async indexDocument(filePath, markdown, title, type) {
    const stats = fs.statSync(filePath);
    const mtime = Math.round(stats.mtimeMs);
    const hash = computeBlake3Hex(markdown);

    const existing = this.db.prepare('SELECT id, mtime, hash FROM documents WHERE path = ? AND EXISTS (SELECT 1 FROM vector_embeddings WHERE doc_path = documents.path)').get(filePath);

    // Fast mtime match: file untouched
    if (existing && existing.mtime === mtime) {
      return { skipped: true, path: filePath, reason: 'mtime-match' };
    }

    // Touched file (mtime changed) but identical BLAKE3 content hash: update mtime without re-embedding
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

    // Renamed or duplicate content check across documents: reuse existing vectors without re-embedding
    const hashMatch = this.db.prepare('SELECT id, path FROM documents WHERE hash = ? AND path != ? AND EXISTS (SELECT 1 FROM vector_embeddings WHERE doc_path = documents.path) LIMIT 1').get(hash, filePath);
    if (hashMatch) {
      const tx = this.db.transaction(() => {
        clearDocument();
        this.db.prepare('DELETE FROM vector_embeddings WHERE doc_path = ?').run(filePath);
        this.db.prepare('DELETE FROM fts_chunks WHERE doc_path = ?').run(filePath);

        const docInfo = insertDocument();
        insertChunkRows(Number(docInfo.lastInsertRowid), this.chunkMarkdown(markdown));

        const existingVectors = this.db.prepare('SELECT heading_path, text, embedding FROM vector_embeddings WHERE doc_path = ?').all(hashMatch.path);
        const insertVec = this.db.prepare(`
          INSERT INTO vector_embeddings (doc_path, heading_path, text, embedding, dim, created_at)
          VALUES (?, ?, ?, ?, 256, ?)
        `);
        const insertFts = this.db.prepare(`
          INSERT INTO fts_chunks (chunk_id, doc_path, heading_path, text)
          VALUES (?, ?, ?, ?)
        `);

        for (const v of existingVectors) {
          const info = insertVec.run(filePath, v.heading_path, v.text, v.embedding, Date.now());
          const chunkId = Number(info.lastInsertRowid);
          insertFts.run(chunkId, filePath, v.heading_path, v.text);
        }
      });
      tx();
      return { skipped: true, path: filePath, reason: 'content-reused-from-rename' };
    }

    const tx = this.db.transaction(() => {
      // Clean previous records
      clearDocument();
      this.db.prepare('DELETE FROM vector_embeddings WHERE doc_path = ?').run(filePath);
      this.db.prepare('DELETE FROM fts_chunks WHERE doc_path = ?').run(filePath);

      // Insert document
      const docInfo = insertDocument();
      const docId = Number(docInfo.lastInsertRowid);

      // Chunk and embed
      const chunks = this.chunkMarkdown(markdown);
      const insertVec = this.db.prepare(`
        INSERT INTO vector_embeddings (doc_path, heading_path, text, embedding, dim, created_at)
        VALUES (?, ?, ?, ?, 256, ?)
      `);
      const insertFts = this.db.prepare(`
        INSERT INTO fts_chunks (chunk_id, doc_path, heading_path, text)
        VALUES (?, ?, ?, ?)
      `);

      for (const chunk of chunks) {
        const embeddingBlob = this.generate256Embedding(chunk.text);
        const info = insertVec.run(filePath, chunk.heading, chunk.text, embeddingBlob, Date.now());
        const chunkId = Number(info.lastInsertRowid);
        insertFts.run(chunkId, filePath, chunk.heading, chunk.text);
      }

      insertChunkRows(docId, chunks);
    });

    tx();
    return { skipped: false, path: filePath };
  }

  /**
   * Reciprocal Rank Fusion (RRF) Hybrid Search (<50ms)
   */
  search(query, limit = 5) {
    const startTime = Date.now();
    const cleanQuery = query.replace(/['"*]/g, ' ').trim();
    if (!cleanQuery) return { hits: [], latencyMs: 0 };

    // 1. BM25 keyword hits from FTS5
    let ftsHits = [];
    try {
      ftsHits = this.db.prepare(`
        SELECT chunk_id, doc_path, heading_path, text, (bm25(fts_chunks, 1.0, 0.4) * -1.0) as score
        FROM fts_chunks
        WHERE fts_chunks MATCH ?
        ORDER BY score DESC
        LIMIT 20
      `).all(cleanQuery + '*');
    } catch {
      // Simple fallback if wildcards error
      ftsHits = this.db.prepare(`
        SELECT chunk_id, doc_path, heading_path, text, 1.0 as score
        FROM fts_chunks
        WHERE text LIKE ?
        LIMIT 20
      `).all(`%${cleanQuery}%`);
    }

    // 2. Vector Cosine Similarity
    const qVecBuf = this.generate256Embedding(cleanQuery);
    const allVecs = this.db.prepare('SELECT chunk_id, doc_path, heading_path, text, embedding FROM vector_embeddings').all();

    const scoredVecs = allVecs.map(row => ({
      chunk_id: row.chunk_id,
      doc_path: row.doc_path,
      heading_path: row.heading_path,
      text: row.text,
      similarity: this.cosineSimilarity(qVecBuf, row.embedding)
    })).sort((a, b) => b.similarity - a.similarity).slice(0, 20);

    // 3. Reciprocal Rank Fusion: 1 / (60 + rank)
    const k = 60;
    const rrfMap = new Map();

    ftsHits.forEach((hit, rank) => {
      const score = 1.0 / (k + rank + 1);
      rrfMap.set(hit.chunk_id, {
        chunkId: hit.chunk_id,
        docPath: hit.doc_path,
        headingPath: hit.heading_path,
        text: hit.text,
        rrfScore: score
      });
    });

    scoredVecs.forEach((hit, rank) => {
      const score = 1.0 / (k + rank + 1);
      if (rrfMap.has(hit.chunk_id)) {
        rrfMap.get(hit.chunk_id).rrfScore += score;
      } else {
        rrfMap.set(hit.chunk_id, {
          chunkId: hit.chunk_id,
          docPath: hit.doc_path,
          headingPath: hit.heading_path,
          text: hit.text,
          rrfScore: score
        });
      }
    });

    const sortedHits = Array.from(rrfMap.values())
      .sort((a, b) => b.rrfScore - a.rrfScore)
      .slice(0, limit)
      .map((h, i) => ({
        ...h,
        tag: `[S${i + 1}]`,
        rrfScore: parseFloat(h.rrfScore.toFixed(5))
      }));

    const latencyMs = Date.now() - startTime;
    return {
      hits: sortedHits,
      latencyMs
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

