export interface MemoryNode {
  id: number;
  fact: string;
  confidence: number;
  created_at: string;
}

/**
 * Ensures the `user_memory_nodes` table exists on any SQLite connection or VectorStore instance.
 */
export function ensureMemorySchema(dbOrStore: any): any {
  const rawDb = dbOrStore?.db || dbOrStore;
  if (!rawDb || typeof rawDb.exec !== 'function') return null;
  try {
    rawDb.exec(`
      CREATE TABLE IF NOT EXISTS user_memory_nodes (
        id INTEGER PRIMARY KEY,
        fact TEXT,
        confidence REAL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
  } catch {}
  return rawDb;
}

/**
 * Retrieves top active user memory facts ordered by confidence and recency.
 */
export function getTopMemories(dbOrStore: any, limit = 10): string[] {
  const rawDb = ensureMemorySchema(dbOrStore);
  if (!rawDb || typeof rawDb.prepare !== 'function') return [];
  try {
    const rows = rawDb
      .prepare(
        `SELECT id, fact, confidence, created_at
         FROM user_memory_nodes
         WHERE fact IS NOT NULL AND TRIM(fact) != ''
         ORDER BY COALESCE(confidence, 1.0) DESC, id DESC
         LIMIT ?`
      )
      .all(limit) as MemoryNode[];
    return rows.map((r) => String(r.fact).trim()).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Formats retrieved memories into a concise system prompt preamble.
 */
export function formatMemoriesForPrompt(memories: string[]): string {
  if (!Array.isArray(memories) || memories.length === 0) return '';
  const numbered = memories.map((fact, idx) => `${idx + 1}. ${fact}`).join('\n');
  return `User Preferences:\n${numbered}\n\n`;
}

/**
 * Saves extracted user preferences/facts into `user_memory_nodes`, deduplicating case-insensitively.
 */
export function saveMemoryFacts(dbOrStore: any, facts: string[], defaultConfidence = 0.95): number {
  const rawDb = ensureMemorySchema(dbOrStore);
  if (!rawDb || typeof rawDb.prepare !== 'function' || !Array.isArray(facts) || facts.length === 0) {
    return 0;
  }

  let inserted = 0;
  try {
    const existingRows = rawDb.prepare('SELECT fact FROM user_memory_nodes WHERE fact IS NOT NULL').all() as Array<{ fact: string }>;
    const existingSet = new Set(existingRows.map((r) => String(r.fact).trim().toLowerCase()));
    const insertStmt = rawDb.prepare(
      'INSERT INTO user_memory_nodes (fact, confidence) VALUES (?, ?)'
    );

    const tx = rawDb.transaction((items: string[]) => {
      for (const raw of items) {
        if (typeof raw !== 'string') continue;
        const cleaned = raw.trim().replace(/^[-*•\d.)\s]+/, '').trim();
        if (!cleaned || cleaned.length < 3) continue;
        const key = cleaned.toLowerCase();
        if (existingSet.has(key)) continue;
        existingSet.add(key);
        insertStmt.run(cleaned, defaultConfidence);
        inserted++;
      }
    });

    tx(facts);
  } catch (err) {
    console.warn('[MemoryStore] Failed to save memory facts:', err);
  }

  return inserted;
}

/**
 * Deterministic local heuristic extractor used when air-gapped or when no local/cloud model returns JSON.
 */
export function extractHeuristicFactsFromMessages(messages: Array<{ role?: string; content?: string }>): string[] {
  const facts: string[] = [];
  if (!Array.isArray(messages)) return facts;

  const patterns: Array<{ regex: RegExp; transform: (m: RegExpMatchArray) => string }> = [
    {
      regex: /\b(?:i\s+prefer|please\s+always\s+use|always\s+use|always\s+respond\s+with|always\s+reply\s+in|my\s+preference\s+is)\s+([^.!?\n]{3,120})/i,
      transform: (m) => `User prefers: ${m[1].trim()}`
    },
    {
      regex: /\b(?:never\s+use|do\s+not\s+use|don't\s+use|avoid\s+using)\s+([^.!?\n]{3,120})/i,
      transform: (m) => `Avoid: ${m[1].trim()}`
    },
    {
      regex: /\b(?:my\s+name\s+is|call\s+me|i\s+am\s+a|i'm\s+a|i\s+work\s+with|i\s+use)\s+([^.!?\n]{3,120})/i,
      transform: (m) => m[0].trim()
    },
    {
      regex: /\b(?:keep\s+answers|keep\s+responses|format\s+responses)\s+([^.!?\n]{3,120})/i,
      transform: (m) => `Response style: ${m[0].trim()}`
    }
  ];

  for (const msg of messages) {
    if (!msg || (msg.role && msg.role !== 'user')) continue;
    const text = String(msg.content || '').trim();
    if (!text) continue;

    for (const { regex, transform } of patterns) {
      const match = text.match(regex);
      if (match) {
        facts.push(transform(match));
      }
    }
  }

  return [...new Set(facts)];
}

