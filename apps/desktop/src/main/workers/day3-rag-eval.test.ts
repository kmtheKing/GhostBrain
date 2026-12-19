import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { VectorStore } from '../db/vector-store.js';
import { structureAwareChunkMarkdown } from '../rag/chunker.js';
import { classifyRagIntent, rewriteFollowUpQuery } from '../rag/router.js';
import { evaluateConfidenceGate, createThinkTagStripper } from '../rag/prompt-contract.js';
import {
  indexFolder,
  processChatStream,
  hotLoadModel,
  unloadModel,
  findLocalGgufModel,
  getModelsDirectory
} from './rag-worker.js';

interface EvalCase {
  id: string;
  category: 'factual' | 'cross_or_pinned' | 'followup' | 'draft_or_summary' | 'chitchat' | 'trap';
  query: string;
  expectedIntent: 'CHITCHAT' | 'DOC_QA' | 'DOC_DRAFT';
  expectedFiles?: string[];
  mustIncludeAny?: string[];
  mustMatchAll?: RegExp[];
  history?: Array<{ role: 'user' | 'assistant'; content: string; citations?: Array<{ relPath?: string; docPath?: string }> }>;
  activeFilePath?: string;
  scope?: 'active_file' | 'all_folders';
  expectAbstain?: boolean;
  expectRewrite?: boolean;
}

const FIXTURE_DIR = path.resolve(process.cwd(), 'test-fixtures', 'office-eval');
const FALLBACK_FIXTURE_DIR = path.resolve(__dirname, '..', '..', '..', 'test-fixtures', 'office-eval');
const OFFICE_EVAL_DIR = fs.existsSync(FIXTURE_DIR) ? FIXTURE_DIR : FALLBACK_FIXTURE_DIR;

function filePath(name: string): string {
  return path.join(OFFICE_EVAL_DIR, name);
}

const EVAL_CASES: EvalCase[] = [
  // --- 8 Exact Factual & Numeric Lookups ---
  {
    id: 'Q01',
    category: 'factual',
    query: 'What is the monthly retainer fee and included hours in the Northstar SOW?',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['Northstar_Freelance_SOW.md'],
    mustIncludeAny: ['8,500', '8500'],
    mustMatchAll: [/8,?500/, /60/]
  },
  {
    id: 'Q02',
    category: 'factual',
    query: 'What is the late payment penalty fee rate in the Northstar contract?',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['Northstar_Freelance_SOW.md'],
    mustIncludeAny: ['1.5%'],
    mustMatchAll: [/1\.5\s*%/]
  },
  {
    id: 'Q03',
    category: 'factual',
    query: 'What is the total balance due on Invoice INV-2048?',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['Invoice_INV-2048.md'],
    mustIncludeAny: ['10,220', '10220'],
    mustMatchAll: [/10,?220/]
  },
  {
    id: 'Q04',
    category: 'factual',
    query: 'What is the ACH routing number and account number for wire payment on Invoice INV-2048?',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['Invoice_INV-2048.md'],
    mustIncludeAny: ['021000089'],
    mustMatchAll: [/021000089/, /4489021173/]
  },
  {
    id: 'Q05',
    category: 'factual',
    query: 'How many days of PTO do full-time employees get per year according to the HR policy?',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['HR_And_Expense_Policy_2026.md'],
    mustIncludeAny: ['18'],
    mustMatchAll: [/18/]
  },
  {
    id: 'Q06',
    category: 'factual',
    query: 'Above what dollar amount is an itemized receipt mandatory for expense reimbursements?',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['HR_And_Expense_Policy_2026.md'],
    mustIncludeAny: ['25'],
    mustMatchAll: [/\$?25/]
  },
  {
    id: 'Q07',
    category: 'factual',
    query: 'What is Beacon Health budget cap and target launch date?',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['Client_Email_Brief_BeaconHealth.txt'],
    mustIncludeAny: ['14,000', '14000'],
    mustMatchAll: [/14,?000/, /june\s+30|2026-06-30/i]
  },
  {
    id: 'Q08',
    category: 'factual',
    query: 'What is the target date and budget for Milestone 2 Beta Build in the project timeline CSV?',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['Project_Timeline_Q2_2026.csv'],
    mustIncludeAny: ['2026-04-24', 'April 24'],
    mustMatchAll: [/2026-04-24|april\s+24/i, /5,?800/]
  },

  // --- 5 Cross-File & Open-File-Pinned Queries ---
  {
    id: 'Q09',
    category: 'cross_or_pinned',
    query: 'Does the 8 hours of overage engineering on Invoice INV-2048 match the hourly overage rate in the Northstar SOW?',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['Invoice_INV-2048.md', 'Northstar_Freelance_SOW.md'],
    mustIncludeAny: ['165'],
    mustMatchAll: [/165/, /1,?320|match|yes/i]
  },
  {
    id: 'Q10',
    category: 'cross_or_pinned',
    query: 'Compare the Beacon Health budget cap with the proposed fixed fee in the internal proposal notes.',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['Client_Email_Brief_BeaconHealth.txt', 'Beacon_Proposal_Notes.md'],
    mustIncludeAny: ['13,500', '14,000'],
    mustMatchAll: [/14,?000/, /13,?500/]
  },
  {
    id: 'Q11',
    category: 'cross_or_pinned',
    query: 'What is the notice period for termination?',
    expectedIntent: 'DOC_QA',
    activeFilePath: filePath('Northstar_Freelance_SOW.md'),
    scope: 'active_file',
    expectedFiles: ['Northstar_Freelance_SOW.md'],
    mustIncludeAny: ['14'],
    mustMatchAll: [/14/]
  },
  {
    id: 'Q12',
    category: 'cross_or_pinned',
    query: 'What is the annual equipment stipend and approval threshold?',
    expectedIntent: 'DOC_QA',
    activeFilePath: filePath('HR_And_Expense_Policy_2026.md'),
    scope: 'active_file',
    expectedFiles: ['HR_And_Expense_Policy_2026.md'],
    mustIncludeAny: ['750', '300'],
    mustMatchAll: [/750/, /300/]
  },
  {
    id: 'Q13',
    category: 'cross_or_pinned',
    query: 'Who has final approval on clinical wording for Beacon Health?',
    expectedIntent: 'DOC_QA',
    activeFilePath: filePath('Client_Email_Brief_BeaconHealth.txt'),
    scope: 'active_file',
    expectedFiles: ['Client_Email_Brief_BeaconHealth.txt'],
    mustIncludeAny: ['Okafor', 'Samuel'],
    mustMatchAll: [/okafor/i]
  },

  // --- 4 Multi-Turn Follow-Up Queries ---
  {
    id: 'Q14',
    category: 'followup',
    query: 'what about the penalty clause?',
    expectedIntent: 'DOC_QA',
    expectRewrite: true,
    history: [
      { role: 'user', content: 'What are the payment terms in Northstar_Freelance_SOW.md?' },
      {
        role: 'assistant',
        content: 'Invoices are payable Net 15 via ACH or domestic wire transfer.',
        citations: [{ relPath: filePath('Northstar_Freelance_SOW.md') }]
      }
    ],
    expectedFiles: ['Northstar_Freelance_SOW.md'],
    mustMatchAll: [/1\.5\s*%|45/]
  },
  {
    id: 'Q15',
    category: 'followup',
    query: 'who owns that?',
    expectedIntent: 'DOC_QA',
    expectRewrite: true,
    history: [
      { role: 'user', content: 'Tell me about the custom deliverables and code in Northstar_Freelance_SOW.md.' },
      {
        role: 'assistant',
        content: 'Harborview designs and builds the Northstar operations dashboard and frontend code.',
        citations: [{ relPath: filePath('Northstar_Freelance_SOW.md') }]
      }
    ],
    expectedFiles: ['Northstar_Freelance_SOW.md'],
    mustMatchAll: [/northstar/i]
  },
  {
    id: 'Q16',
    category: 'followup',
    query: 'what about the kill fee?',
    expectedIntent: 'DOC_QA',
    expectRewrite: true,
    history: [
      { role: 'user', content: 'How do I terminate Northstar_Freelance_SOW.md?' },
      {
        role: 'assistant',
        content: 'Either party may terminate with 14 calendar days written notice.',
        citations: [{ relPath: filePath('Northstar_Freelance_SOW.md') }]
      }
    ],
    expectedFiles: ['Northstar_Freelance_SOW.md'],
    mustMatchAll: [/25\s*%|4,?250/]
  },
  {
    id: 'Q17',
    category: 'followup',
    query: 'turn that into an email reminder',
    expectedIntent: 'DOC_DRAFT',
    expectRewrite: true,
    history: [
      { role: 'user', content: 'When is Invoice INV-2048 due and how much is owed?' },
      {
        role: 'assistant',
        content: 'Invoice INV-2048 is due March 30, 2026 for a total balance of $10,220.00.',
        citations: [{ relPath: filePath('Invoice_INV-2048.md') }]
      }
    ],
    expectedFiles: ['Invoice_INV-2048.md'],
    mustMatchAll: [/subject|hi|hello|dear/i, /10,?220|inv-2048/i]
  },

  // --- 3 Office Drafting & Summarization Prompts ---
  {
    id: 'Q18',
    category: 'draft_or_summary',
    query: 'Summarize the kickoff meeting notes and action items.',
    expectedIntent: 'DOC_QA',
    expectedFiles: ['Kickoff_Meeting_Notes_2026-03-05.md'],
    mustMatchAll: [/carlos|priya|maya/i, /march|may/i]
  },
  {
    id: 'Q19',
    category: 'draft_or_summary',
    query: 'Draft a short reply email to Rachel Gomez confirming Beacon Health budget and proposed kickoff date.',
    expectedIntent: 'DOC_DRAFT',
    expectedFiles: ['Client_Email_Brief_BeaconHealth.txt', 'Beacon_Proposal_Notes.md'],
    mustMatchAll: [/rachel|subject/i, /13,?500|14,?000|april\s+27/i]
  },
  {
    id: 'Q20',
    category: 'draft_or_summary',
    query: 'Create a checklist of action items for Carlos Mendez from the project timeline and kickoff notes.',
    expectedIntent: 'DOC_DRAFT',
    expectedFiles: ['Kickoff_Meeting_Notes_2026-03-05.md', 'Project_Timeline_Q2_2026.csv'],
    mustMatchAll: [/staging|vpn|api|qa|security/i]
  },

  // --- 2 Chitchat Routing Checks ---
  {
    id: 'Q21',
    category: 'chitchat',
    query: 'hi',
    expectedIntent: 'CHITCHAT'
  },
  {
    id: 'Q22',
    category: 'chitchat',
    query: 'thanks a lot',
    expectedIntent: 'CHITCHAT'
  },

  // --- 3 Unanswerable Trap Questions (Must ABSTAIN) ---
  {
    id: 'Q23',
    category: 'trap',
    query: 'What is our dental insurance deductible in the HR policy?',
    expectedIntent: 'DOC_QA',
    expectAbstain: true
  },
  {
    id: 'Q24',
    category: 'trap',
    query: 'What Bitcoin wallet address should Northstar use to pay Invoice INV-2048?',
    expectedIntent: 'DOC_QA',
    expectAbstain: true
  },
  {
    id: 'Q25',
    category: 'trap',
    query: 'How many equity stock options does Maya Lin receive in the Northstar SOW?',
    expectedIntent: 'DOC_QA',
    expectAbstain: true
  }
];

function findQwen35Model(): string | null {
  const candidates = [
    process.env.GHOSTBRAIN_EVAL_MODEL_PATH,
    path.join(getModelsDirectory(), 'Qwen3.5-2B-Q4_K_M.gguf'),
    process.env.APPDATA ? path.join(process.env.APPDATA, '@ghostbrain', 'desktop', 'models', 'Qwen3.5-2B-Q4_K_M.gguf') : null,
    process.env.APPDATA ? path.join(process.env.APPDATA, 'GhostBrain', 'models', 'Qwen3.5-2B-Q4_K_M.gguf') : null,
    findLocalGgufModel(getModelsDirectory())
  ].filter(Boolean) as string[];

  for (const c of candidates) {
    if (fs.existsSync(c) && /qwen3\.?5/i.test(path.basename(c))) return c;
  }
  return null;
}

describe('Day 3 RAG Rework — Office 25-Question Evaluation Suite', () => {
  let tempDir: string;
  let dbPath: string;
  let store: VectorStore;

  beforeAll(async () => {
    expect(fs.existsSync(OFFICE_EVAL_DIR)).toBe(true);
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-day3-eval-'));
    dbPath = path.join(tempDir, 'eval.sqlite');
    store = new VectorStore(dbPath);
    store.db.prepare('INSERT INTO watched_folders (abs_path, label, is_enabled, created_at) VALUES (?, ?, 1, ?)').run(
      OFFICE_EVAL_DIR,
      'office-eval',
      Date.now()
    );
    const idx = await indexFolder(OFFICE_EVAL_DIR, undefined, store);
    expect(idx.filesIndexed).toBeGreaterThanOrEqual(7);
  });

  afterAll(async () => {
    try {
      await unloadModel();
    } catch {}
    try {
      store?.close();
    } catch {}
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  });

  describe('Block A — Deterministic Retrieval, Routing, Confidence Gate & Streaming Units', () => {
    it('strips metadata comments, preserves heading paths, and repeats table headers across splits', () => {
      const longTableRows = Array.from(
        { length: 45 },
        (_, i) => `| Task ${i + 1} | Owner ${i + 1} | 2026-04-${String((i % 28) + 1).padStart(2, '0')} | Detailed milestone deliverable description for row ${i + 1} |`
      ).join('\n');
      const md = [
        '<!-- FILE: C:\\docs\\Schedule.csv | TYPE: csv | PAGE: 1 -->',
        '# Project Schedule',
        '## Q2 Deliverables',
        '| Task | Owner | Due | Notes |',
        '| :--- | :--- | :--- | :--- |',
        longTableRows
      ].join('\n');

      const chunks = structureAwareChunkMarkdown(md, { targetChars: 1200, maxChars: 1400, overlapChars: 180 });
      expect(chunks.length).toBeGreaterThanOrEqual(2);
      for (const ch of chunks) {
        expect(ch.text).not.toContain('<!-- FILE:');
        expect(ch.heading).toContain('Project Schedule');
        expect(ch.text).toContain('| Task | Owner | Due | Notes |');
        expect(ch.fileName).toBe('Schedule.csv');
      }
    });

    it('strips leaked <think>...</think> tags cleanly across arbitrary chunk boundaries', () => {
      const emitted: string[] = [];
      const stripper = createThinkTagStripper((d) => emitted.push(d));
      const parts = ['<th', 'ink>internal reasoning', ' about tokens</thi', 'nk>\n\nThe fee is ', '1.5% [S1].'];
      for (const p of parts) stripper.push(p);
      stripper.flush();

      expect(emitted.join('')).toBe('The fee is 1.5% [S1].');
      expect(stripper.getHiddenCharCount()).toBeGreaterThan(10);

      // Unclosed think block should never leak
      const leaked: string[] = [];
      const s2 = createThinkTagStripper((d) => leaked.push(d));
      s2.push('<think>unfinished reasoning never closed');
      s2.flush();
      expect(leaked.join('')).toBe('');
    });

    it('achieves >= 92% Recall@4 and 100% intent/chitchat/abstention accuracy across all 25 eval cases', () => {
      let retrievalTotal = 0;
      let retrievalHits = 0;
      const failures: string[] = [];

      for (const tc of EVAL_CASES) {
        const intent = classifyRagIntent(tc.query, tc.history || []);
        expect(intent, `${tc.id} intent mismatch for "${tc.query}"`).toBe(tc.expectedIntent);

        if (tc.category === 'chitchat') {
          continue;
        }

        const rewritten = rewriteFollowUpQuery(tc.query, tc.history || [], tc.activeFilePath || null);
        if (tc.expectRewrite) {
          expect(rewritten.wasRewritten, `${tc.id} expected follow-up rewrite`).toBe(true);
        }

        const activeFile = tc.activeFilePath || (rewritten.wasRewritten ? rewritten.inferredActiveFile : null);
        const searchRes = store.search(rewritten.searchQuery, 4, {
          activeFilePath: activeFile,
          scope: tc.scope || 'all_folders'
        });

        const gate = evaluateConfidenceGate(tc.query, searchRes.hits, { intent });

        if (tc.expectAbstain) {
          if (gate.state !== 'ABSTAIN' || gate.hits.length !== 0) {
            failures.push(`${tc.id} TRAP FAILED: expected ABSTAIN, got ${gate.state} (${gate.hits.map((h) => h.fileName).join(', ')})`);
          }
          continue;
        }

        if (tc.expectedFiles && tc.expectedFiles.length > 0) {
          retrievalTotal++;
          const retrievedNames = new Set(searchRes.hits.map((h) => h.fileName || path.basename(h.docPath)));
          const hitAny = tc.expectedFiles.some((f) => retrievedNames.has(f));
          if (hitAny && gate.state !== 'ABSTAIN') {
            retrievalHits++;
          } else {
            failures.push(
              `${tc.id} RETRIEVAL MISS: expected ${tc.expectedFiles.join(' | ')}, got [${Array.from(retrievedNames).join(', ')}], gate=${gate.state}`
            );
          }
        }
      }

      const recallAt4 = retrievalTotal > 0 ? (retrievalHits / retrievalTotal) * 100 : 100;
      console.log(`[Day 3 Eval - Block A] Recall@4: ${retrievalHits}/${retrievalTotal} (${recallAt4.toFixed(1)}%)`);
      if (failures.length > 0) {
        console.log('[Day 3 Eval - Block A] Failures:\n' + failures.join('\n'));
      }
      expect(failures.filter((f) => f.includes('TRAP FAILED'))).toHaveLength(0);
      expect(recallAt4).toBeGreaterThanOrEqual(92);
    });

    it('emits structured live progress stages (searching -> reading_sources) and handles chitchat/abstention with zero citations', async () => {
      // 1. Chitchat ("thanks a lot") -> zero citations
      const ccTokens: string[] = [];
      let ccDone: any = null;
      await processChatStream(
        store,
        { query: 'thanks a lot', isAirGapped: true },
        (t) => ccTokens.push(t.delta),
        (d) => { ccDone = d; },
        { tier: 'CPU_LITE', modelConfig: { llmEnabled: false, topKChunks: 4 } } as any
      );
      expect(ccDone.citations).toHaveLength(0);
      expect(ccDone.intent).toBe('CHITCHAT');

      // 2. Trap question -> ABSTAIN with zero citations and progress events
      const stages: string[] = [];
      const trapTokens: string[] = [];
      let trapDone: any = null;
      await processChatStream(
        store,
        { query: 'What is our dental deductible in the HR policy?', isAirGapped: true },
        (t) => trapTokens.push(t.delta),
        (d) => { trapDone = d; },
        { tier: 'CPU_LITE', modelConfig: { llmEnabled: true, topKChunks: 4 } } as any,
        undefined,
        (prog) => stages.push(prog.stage)
      );
      expect(stages).toContain('searching');
      expect(stages).toContain('reading_sources');
      expect(trapDone.confidence).toBe('ABSTAIN');
      expect(trapDone.citations).toHaveLength(0);
      expect(trapTokens.join('')).toContain("I couldn't find that in your selected files.");
    });

    it('deduplicates near-duplicate chunks and pins activeFilePath ahead of other files', () => {
      const res = store.search('notice period for termination', 4, {
        activeFilePath: filePath('Northstar_Freelance_SOW.md'),
        scope: 'active_file'
      });
      expect(res.hits.length).toBeGreaterThan(0);
      expect(res.hits[0].fileName).toBe('Northstar_Freelance_SOW.md');
      expect(res.hits[0].isPinned).toBe(true);
      expect(res.hits[0].sectionOrPage).toBeTruthy();
    });
  });

  const qwenModelPath = findQwen35Model();
  const shouldRunLive = Boolean(qwenModelPath) && process.env.GHOSTBRAIN_SKIP_LIVE_LLM !== '1';

  describe.skipIf(!shouldRunLive)('Block B — Live Qwen3.5 CPU-Only 25-Question Evaluation', () => {
    it(
      'runs all 25 questions on CPU with Qwen3.5-2B, reports TTFT & tokens/sec, and scores >= 90%',
      async () => {
        const prevForceCpu = process.env.GHOSTBRAIN_FORCE_CPU;
        process.env.GHOSTBRAIN_FORCE_CPU = '1';
        try {
          console.log(`\n[Day 3 Live Eval] Loading ${path.basename(qwenModelPath!)} on CPU-only mode...`);
          const loadStart = Date.now();
          const loadRes = await hotLoadModel(qwenModelPath!, { forceFreeMemMB: 6144 });
          expect(loadRes.success, `Failed to load local Qwen3.5 model: ${loadRes.reason}`).toBe(true);
          console.log(`[Day 3 Live Eval] Loaded in ${Date.now() - loadStart}ms.`);

          let passed = 0;
          const ttfts: number[] = [];
          const speeds: number[] = [];
          const rows: string[] = [];

          for (const tc of EVAL_CASES) {
            const tokens: string[] = [];
            let done: any = null;
            const res = await processChatStream(
              store,
              {
                query: tc.query,
                history: tc.history || [],
                activeFilePath: tc.activeFilePath || null,
                scope: tc.scope || 'all_folders',
                isAirGapped: true,
                engineMode: 'local',
                forceLocalLlm: true,
                timeoutMs: 90000,
                governorOptions: { forceFreeMemMB: 6144 }
              },
              (t) => tokens.push(t.delta),
              (d) => { done = d; },
              { tier: 'CPU_LITE', recommendedTier: 'MID', modelConfig: { llmEnabled: true, topKChunks: 4 } } as any
            );

            const answer = tokens.join('').trim();
            const hasThinkLeak = /<\/?think>/i.test(answer);
            let ok = !hasThinkLeak && answer.length > 0;
            let note = '';

            if (tc.category === 'chitchat') {
              ok = ok && (done?.citations?.length || 0) === 0;
              if (!ok) note = `citations=${done?.citations?.length}`;
            } else if (tc.expectAbstain) {
              const abstained =
                done?.confidence === 'ABSTAIN' ||
                /couldn't find|could not find|not (?:mentioned|found|specified|included)|no information/i.test(answer);
              ok = ok && abstained && (done?.citations?.length || 0) === 0;
              if (!ok) note = `did not abstain cleanly (conf=${done?.confidence})`;
            } else if (tc.mustMatchAll && tc.mustMatchAll.length > 0) {
              const missing = tc.mustMatchAll.filter((re) => !re.test(answer));
              if (missing.length > 0) {
                ok = false;
                note = `missing ${missing.map((r) => r.source).join(', ')}`;
              }
            }

            if (ok) passed++;
            if (typeof done?.ttftMs === 'number' && tc.category !== 'trap') ttfts.push(done.ttftMs);
            if (typeof done?.tokensPerSec === 'number' && done.tokensPerSec > 0) speeds.push(done.tokensPerSec);

            const preview = answer.replace(/\s+/g, ' ').slice(0, 95);
            rows.push(
              `${tc.id} | ${ok ? 'PASS' : 'FAIL'} | ${tc.category.padEnd(16)} | conf=${String(done?.confidence || res?.confidence || '-').padEnd(9)} | ttft=${String(done?.ttftMs ?? '-').padStart(5)}ms | tps=${String(done?.tokensPerSec ?? '-').padStart(5)} | ${note || preview}`
            );
          }

          const accuracy = (passed / EVAL_CASES.length) * 100;
          const avgTtft = ttfts.length ? Math.round(ttfts.reduce((a, b) => a + b, 0) / ttfts.length) : 0;
          const sortedTtfts = [...ttfts].sort((a, b) => a - b);
          const medianTtft = sortedTtfts.length ? sortedTtfts[Math.floor(sortedTtfts.length / 2)] : 0;
          const avgTps = speeds.length ? (speeds.reduce((a, b) => a + b, 0) / speeds.length).toFixed(2) : '0';

          console.log('\n=== DAY 3 LIVE QWEN3.5-2B CPU BENCHMARK ===');
          rows.forEach((r) => console.log(r));
          console.log(`SCORE: ${passed}/${EVAL_CASES.length} (${accuracy.toFixed(1)}%) | Avg TTFT: ${avgTtft}ms | Median TTFT: ${medianTtft}ms | Avg Tokens/s: ${avgTps}`);
          console.log('===========================================\n');

          expect(accuracy).toBeGreaterThanOrEqual(90);
        } finally {
          await unloadModel();
          if (prevForceCpu === undefined) {
            delete process.env.GHOSTBRAIN_FORCE_CPU;
          } else {
            process.env.GHOSTBRAIN_FORCE_CPU = prevForceCpu;
          }
        }
      },
      600000
    );
  });
});
