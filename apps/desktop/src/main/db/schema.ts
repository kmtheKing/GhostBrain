export const SCHEMA_V1 = `
-- Pragmas are executed per-connection
CREATE TABLE IF NOT EXISTS schema_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS watched_folders (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  abs_path      TEXT NOT NULL UNIQUE,
  label         TEXT,
  include_globs TEXT NOT NULL DEFAULT '["**/*.{md,txt,pdf,docx,pptx,xlsx,html}"]',
  exclude_globs TEXT NOT NULL DEFAULT '["**/node_modules/**","**/.git/**"]',
  is_enabled    INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0,1)),
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  folder_id    INTEGER REFERENCES watched_folders(id) ON DELETE CASCADE,
  rel_path     TEXT,
  path         TEXT UNIQUE,
  content_hash BLOB,
  hash         TEXT,
  mime         TEXT,
  size_bytes   INTEGER DEFAULT 0,
  mtime_ms     INTEGER DEFAULT 0,
  mtime        INTEGER DEFAULT 0,
  parser       TEXT,
  title        TEXT,
  type         TEXT,
  raw_markdown TEXT,
  status       TEXT NOT NULL DEFAULT 'indexed'
               CHECK (status IN ('pending','parsing','embedding','indexed','error','deleted')),
  error        TEXT,
  indexed_at   INTEGER
);
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(status);
CREATE INDEX IF NOT EXISTS idx_documents_path   ON documents(path);

CREATE TABLE IF NOT EXISTS chunks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id  INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  folder_id    INTEGER NOT NULL,
  ordinal      INTEGER NOT NULL,
  chunk_hash   BLOB NOT NULL,
  heading_path TEXT,
  text         TEXT NOT NULL,
  token_count  INTEGER NOT NULL,
  char_start   INTEGER NOT NULL,
  char_end     INTEGER NOT NULL,
  UNIQUE (document_id, ordinal)
);
CREATE INDEX IF NOT EXISTS idx_chunks_hash   ON chunks(chunk_hash);
CREATE INDEX IF NOT EXISTS idx_chunks_folder ON chunks(folder_id);

CREATE TABLE IF NOT EXISTS embedding_cache (
  chunk_hash BLOB NOT NULL,
  model_id   TEXT NOT NULL,
  vector     BLOB NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (chunk_hash, model_id)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS index_jobs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  stage       TEXT NOT NULL CHECK (stage IN ('parse','embed')),
  attempts    INTEGER NOT NULL DEFAULT 0,
  next_run_at INTEGER NOT NULL,
  last_error  TEXT,
  UNIQUE (document_id, stage)
);

CREATE TABLE IF NOT EXISTS conversations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT,
  origin     TEXT NOT NULL DEFAULT 'local' CHECK (origin IN ('local','relay','demo','lan')),
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content         TEXT NOT NULL,
  citations_json  TEXT,
  model_id        TEXT,
  latency_ms      INTEGER,
  created_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);
`;

export const SCHEMA_V2 = `
CREATE TABLE IF NOT EXISTS paired_devices (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('mobile','tablet','laptop')),
  fingerprint  TEXT NOT NULL UNIQUE,
  identity_pub TEXT,
  x25519_pub   BLOB,
  connection   TEXT NOT NULL DEFAULT 'Direct Wi-Fi P2P',
  ip           TEXT,
  permissions  TEXT NOT NULL DEFAULT 'Full Query + Clip',
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','syncing','idle','revoked')),
  last_ping_at INTEGER,
  created_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_paired_devices_status ON paired_devices(status);

CREATE TABLE IF NOT EXISTS pairing_sessions (
  user_code        TEXT PRIMARY KEY,
  device_code_hash TEXT NOT NULL,
  fingerprint      TEXT NOT NULL,
  expires_at       INTEGER NOT NULL,
  created_at       INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pairing_sessions_exp ON pairing_sessions(expires_at);

CREATE TABLE IF NOT EXISTS chat_messages (
  id              TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL DEFAULT 'default',
  role            TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content         TEXT NOT NULL,
  thoughts        TEXT,
  tool_calls      TEXT,
  citations       TEXT,
  is_archived     INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0,1)),
  created_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON chat_messages(conversation_id, is_archived, created_at);

CREATE TABLE IF NOT EXISTS vector_embeddings (
  chunk_id     INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_path     TEXT NOT NULL,
  heading_path TEXT,
  text         TEXT NOT NULL,
  embedding    BLOB NOT NULL,
  dim          INTEGER NOT NULL DEFAULT 256,
  created_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vec_doc_path ON vector_embeddings(doc_path);

CREATE TABLE IF NOT EXISTS user_memory_nodes (
  id         INTEGER PRIMARY KEY,
  fact       TEXT,
  confidence REAL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
`;

// Versioned migration: the worker owns regular FTS rows transactionally with chunks.
// Rollback requires the pre-migration database backup and its matching application build;
// do not recreate external-content triggers against the regular FTS table.
export const SCHEMA_V3 = `
DROP TRIGGER IF EXISTS chunks_ai;
DROP TRIGGER IF EXISTS chunks_ad;
INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('worker_fts_migration', '3');
`;
