import Database, { type Database as DatabaseInstance } from 'better-sqlite3-multiple-ciphers';
import * as sqliteVec from 'sqlite-vec';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { SCHEMA_V1, SCHEMA_V2, SCHEMA_V3 } from './schema.js';

let dbInstance: DatabaseInstance | null = null;

export function getDatabasePath(): string {
  if (process.env.GHOSTBRAIN_DB_PATH) {
    const customDbDir = join(process.env.GHOSTBRAIN_DB_PATH, '..');
    if (!existsSync(customDbDir)) {
      mkdirSync(customDbDir, { recursive: true });
    }
    return process.env.GHOSTBRAIN_DB_PATH;
  }

  if (process.env.GHOSTBRAIN_DATA_DIR) {
    const dbDir = join(process.env.GHOSTBRAIN_DATA_DIR, 'data');
    if (!existsSync(dbDir)) {
      mkdirSync(dbDir, { recursive: true });
    }
    return join(dbDir, 'brain.sqlite');
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const electron = require('electron');
    if (electron?.app?.getPath) {
      const userData = electron.app.getPath('userData');
      const dbDir = join(userData, 'data');
      if (!existsSync(dbDir)) {
        mkdirSync(dbDir, { recursive: true });
      }
      return join(dbDir, 'brain.sqlite');
    }
  } catch {}
  return join(process.cwd(), 'brain.sqlite');
}

export function getConfiguredModelsDir(db: DatabaseInstance | null = dbInstance): string | null {
  if (process.env.GHOSTBRAIN_MODELS_DIR) {
    return process.env.GHOSTBRAIN_MODELS_DIR;
  }
  if (db) {
    try {
      const row = db
        .prepare("SELECT value FROM schema_meta WHERE key IN ('custom_models_dir', 'models_dir') LIMIT 1")
        .get() as { value?: string } | undefined;
      if (row?.value && row.value.trim()) {
        return row.value.trim();
      }
    } catch {}
  }
  return null;
}

export function initDatabase(customPath?: string): DatabaseInstance {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = customPath || getDatabasePath();
  const db = new Database(dbPath);

  // Apply performance & integrity pragmas
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('temp_store = MEMORY');

  // Load sqlite-vec extension
  try {
    sqliteVec.load(db);
  } catch (err) {
    console.warn('[DB] sqlite-vec failed to load natively; vector search will fallback:', err);
  }

  // Execute base tables
  db.exec(SCHEMA_V1);
  db.exec(SCHEMA_V2);

  // Auto-migrate documents columns for unified VectorStore ingestion
  const colsToAdd = [
    { name: 'path', type: 'TEXT' },
    { name: 'mtime', type: 'INTEGER' },
    { name: 'hash', type: 'TEXT' },
    { name: 'title', type: 'TEXT' },
    { name: 'type', type: 'TEXT' },
    { name: 'raw_markdown', type: 'TEXT' }
  ];
  for (const col of colsToAdd) {
    try {
      db.exec(`ALTER TABLE documents ADD COLUMN ${col.name} ${col.type};`);
    } catch {
      // Column already exists
    }
  }

  // Auto-migrate paired_devices for identity_pub key exchange
  try {
    const pairedCols = db.pragma('table_info(paired_devices)').map((c: any) => c.name);
    if (!pairedCols.includes('identity_pub')) {
      db.exec('ALTER TABLE paired_devices ADD COLUMN identity_pub TEXT;');
    }
  } catch (err) {
    console.warn('[DB] Could not migrate paired_devices table:', err);
  }

  // Ensure vector_embeddings table exists
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS vector_embeddings (
        chunk_id INTEGER PRIMARY KEY AUTOINCREMENT,
        doc_path TEXT NOT NULL,
        heading_path TEXT,
        text TEXT NOT NULL,
        embedding BLOB NOT NULL,
        dim INTEGER NOT NULL DEFAULT 256,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_vec_doc_path ON vector_embeddings(doc_path);
    `);
  } catch (err) {
    console.warn('[DB] Could not initialize vector_embeddings table:', err);
  }

  // Ensure unified fts_chunks virtual table with doc_path
  try {
    let needsFtsCreation = true;
    try {
      db.prepare('SELECT doc_path FROM fts_chunks LIMIT 0').run();
      needsFtsCreation = false;
    } catch {
      try {
        db.exec('DROP TABLE IF EXISTS fts_chunks;');
      } catch {}
    }

    if (needsFtsCreation) {
      db.exec(`
        CREATE VIRTUAL TABLE IF NOT EXISTS fts_chunks USING fts5(
          chunk_id UNINDEXED,
          doc_path,
          heading_path,
          text,
          tokenize='porter unicode61 remove_diacritics 2'
        );
      `);
    }
  } catch (err) {
    console.warn('[DB] Could not initialize fts_chunks virtual table:', err);
  }

  db.transaction(() => db.exec(SCHEMA_V3))();

  // Set schema metadata version if missing
  const checkVersion = db.prepare('SELECT value FROM schema_meta WHERE key = ?').get('schema_version');
  if (!checkVersion) {
    db.prepare('INSERT INTO schema_meta (key, value) VALUES (?, ?)').run('schema_version', '1.0.0');
    db.prepare('INSERT INTO schema_meta (key, value) VALUES (?, ?)').run('embedding_model_id', 'all-MiniLM-L6-v2');
    db.prepare('INSERT INTO schema_meta (key, value) VALUES (?, ?)').run('embedding_dims', '384');
  }

  const configuredModels = getConfiguredModelsDir(db);
  if (configuredModels && !process.env.GHOSTBRAIN_MODELS_DIR) {
    process.env.GHOSTBRAIN_MODELS_DIR = configuredModels;
  }

  dbInstance = db;
  return db;
}

export function getDatabase(): DatabaseInstance {
  if (!dbInstance) {
    return initDatabase();
  }
  return dbInstance;
}

export function closeDatabase(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {}
    dbInstance = null;
  }
}
