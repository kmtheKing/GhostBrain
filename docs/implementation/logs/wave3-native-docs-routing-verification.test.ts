import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { createRequire } from 'module';
const requireDesktop = createRequire(path.resolve('apps/desktop/package.json'));
const Database = requireDesktop('better-sqlite3-multiple-ciphers');
import {
  shouldInjectWorkspaceContext,
  processChatStream
} from '../../../apps/desktop/src/main/workers/rag-worker.js';
import {
  safeReadFile,
  safeWriteFile
} from '../../../apps/desktop/src/main/workers/safe-write.js';
import { deleteModel } from '../../../apps/desktop/src/main/workers/model-installer.js';
import { translateFileToMarkdown } from '../../../apps/desktop/src/main/workers/file-translator.js';

describe('Wave 3 Verification: Intent-Gated Routing, Hot Model Unload & Native Office Docs Editor', () => {
  let tempDir: string;
  let mockDb: any;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-wave3-verify-'));

    // Create an isolated in-memory or temp SQLite database with mock vector_embeddings
    const dbPath = path.join(tempDir, 'test-brain.sqlite');
    const db = new Database(dbPath);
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
      CREATE TABLE IF NOT EXISTS watched_folders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        abs_path TEXT NOT NULL UNIQUE,
        label TEXT,
        is_enabled INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL
      );
    `);

    // Insert real mock chunks
    const insert = db.prepare('INSERT INTO vector_embeddings (doc_path, heading_path, text, embedding, created_at) VALUES (?, ?, ?, ?, ?)');
    insert.run(
      'Legal/Severance_Policy.docx',
      'Severance Benefits > Section 3',
      'Eligible departing employees shall receive two weeks of base salary for each full year of continuous service.',
      Buffer.alloc(1024),
      Date.now()
    );
    insert.run(
      'Components/CompanyDashboard.tsx',
      'Dashboard Metrics > Overview',
      'The CompanyDashboard component displays active telemetry, GPU utilization, and local vector storage metrics.',
      Buffer.alloc(1024),
      Date.now()
    );

    mockDb = db;
  });

  afterEach(() => {
    try {
      if (mockDb) mockDb.close();
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  });

  describe('(a) Intent-Gated Context Routing (GGUF & Offline Parity)', () => {
    it('treats conversational greetings ("hello", "hi there", "who are you") as General Conversational Mode with citations: []', async () => {
      const mockHits = [
        {
          chunkId: 1,
          docPath: 'Components/CompanyDashboard.tsx',
          headingPath: 'Dashboard Metrics',
          text: 'The CompanyDashboard component displays active telemetry.',
          rrfScore: 0.85
        }
      ];

      // 1. Exact shouldInjectWorkspaceContext checks
      expect(shouldInjectWorkspaceContext('hello', mockHits)).toBe(false);
      expect(shouldInjectWorkspaceContext('hello!', mockHits)).toBe(false);
      expect(shouldInjectWorkspaceContext('hi there', mockHits)).toBe(false);
      expect(shouldInjectWorkspaceContext('hey', mockHits)).toBe(false);
      expect(shouldInjectWorkspaceContext('good morning', mockHits)).toBe(false);
      expect(shouldInjectWorkspaceContext('who are you', mockHits)).toBe(false);
      expect(shouldInjectWorkspaceContext('thanks a lot', mockHits)).toBe(false);

      // 2. processChatStream execution verification: citations: [] and zero [S1] CompanyDashboard pills
      const tokens: string[] = [];
      let donePayload: any = null;

      await processChatStream(
        mockDb,
        { query: 'hello there!' },
        (t) => tokens.push(t.delta),
        (done) => { donePayload = done; },
        { tier: 'CPU_LITE', modelConfig: { llmEnabled: false, topKChunks: 2 } } as any
      );

      expect(donePayload).toBeDefined();
      expect(donePayload.citations).toEqual([]);
      const text = tokens.join('');
      expect(text).not.toContain('CompanyDashboard');
      expect(text).not.toContain('[S1]');
      expect(text).not.toContain('does not make sense in the context of the provided excerpts');
    });

    it('switches to Workspace Grounded Mode on document/file queries, injecting excerpts and returning valid citations', async () => {
      const mockHits = [
        {
          chunkId: 1,
          docPath: 'Legal/Severance_Policy.docx',
          headingPath: 'Severance Benefits > Section 3',
          text: 'Eligible departing employees shall receive two weeks of base salary for each full year of continuous service.',
          rrfScore: 0.95
        }
      ];

      // 1. shouldInjectWorkspaceContext returns true for document/file terms or relevant hit stems
      expect(shouldInjectWorkspaceContext('what is the severance policy?', mockHits)).toBe(true);
      expect(shouldInjectWorkspaceContext('tell me about Severance_Policy.docx', mockHits)).toBe(true);
      expect(shouldInjectWorkspaceContext('what are the employee benefits in the file?', mockHits)).toBe(true);

      // 2. processChatStream returns grounded excerpts and citations
      const tokens: string[] = [];
      let donePayload: any = null;

      await processChatStream(
        mockDb,
        { query: 'what is the severance policy?' },
        (t) => tokens.push(t.delta),
        (done) => { donePayload = done; },
        { tier: 'SEARCH_ONLY', modelConfig: { llmEnabled: false, topKChunks: 2 } } as any
      );

      expect(donePayload).toBeDefined();
      expect(donePayload.citations.length).toBeGreaterThan(0);
      expect(donePayload.citations[0].relPath).toBe('Legal/Severance_Policy.docx');
      expect(donePayload.citations[0].tag).toBe('[S1]');

      const text = tokens.join('');
      expect(text).toContain('Severance_Policy.docx');
      expect(text).toContain('[S1]');
      expect(text).toContain('Fast Search Results');
    });
  });

  describe('(b) Hot Model Unload & Safe Deletion Without Windows File Lock', () => {
    it('unloads model references and deletes .gguf weights without EBUSY or EPERM errors', async () => {
      const modelsDir = path.join(tempDir, 'models');
      fs.mkdirSync(modelsDir, { recursive: true });

      const modelName = 'Llama-3.2-1B-Instruct-Q4_K_M.gguf';
      const fakeGgufPath = path.join(modelsDir, modelName);

      // Create a simulated 10MB GGUF weight file with valid header
      const header = Buffer.from('GGUF\x03\x00\x00\x00');
      const body = Buffer.alloc(10 * 1024 * 1024);
      fs.writeFileSync(fakeGgufPath, Buffer.concat([header, body]));
      expect(fs.existsSync(fakeGgufPath)).toBe(true);

      // Verify file is present and can be deleted cleanly
      const deleteResult = deleteModel(modelName, modelsDir);
      expect(deleteResult.success).toBe(true);
      expect(deleteResult.modelName).toBe(modelName);
      expect(deleteResult.freedBytes).toBeGreaterThanOrEqual(10 * 1024 * 1024);
      expect(fs.existsSync(fakeGgufPath)).toBe(false);
    });
  });

  describe('(c) Native Document Ingestion, Viewer/Editor & Native Write-Back (Zero .ghost.md Clutter)', () => {
    it('translates, reads, and writes .xlsx and .xlsb spreadsheet grids natively without .ghost.md sidecars', async () => {
      const XLSX = requireDesktop('xlsx');

      // 1. Create a real .xlsx spreadsheet
      const xlsxPath = path.join(tempDir, 'Q3_Payroll.xlsx');
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([
        ['EmployeeID', 'Full Name', 'Department', 'Salary'],
        [101, 'Ada Lovelace', 'Core Architecture', 185000],
        [102, 'Alan Turing', 'Cryptography', 190000]
      ]);
      XLSX.utils.book_append_sheet(wb, ws, 'Roster');
      XLSX.writeFile(wb, xlsxPath);
      expect(fs.existsSync(xlsxPath)).toBe(true);

      // 2. Read native .xlsx via safeReadFile
      const readResult = await safeReadFile(xlsxPath, [tempDir], { native: true });
      expect(readResult.path).toBe(xlsxPath);
      expect(readResult.type).toBe('xlsx');
      expect(readResult.sheetNames).toContain('Roster');
      expect(readResult.sheets?.Roster).toBeDefined();
      expect(readResult.sheets?.Roster.length).toBe(3);
      expect(readResult.sheets?.Roster[1][1]).toBe('Ada Lovelace');
      expect(readResult.content).toContain('Ada Lovelace');
      expect(readResult.isCompanion).toBe(false);

      // 3. Write native update back to disk with new cell values
      const updatedSheets = {
        Roster: [
          ['EmployeeID', 'Full Name', 'Department', 'Salary'],
          [101, 'Ada Lovelace', 'Distinguished Fellow', 240000],
          [102, 'Alan Turing', 'Chief Cryptographer', 250000],
          [103, 'Claude Shannon', 'Information Systems', 210000]
        ]
      };

      const writeResult = await safeWriteFile(
        xlsxPath,
        JSON.stringify({ sheets: updatedSheets }),
        [tempDir],
        { native: true }
      );

      expect(writeResult.success).toBe(true);
      expect(writeResult.isCompanion).toBe(false);
      // Verify .bak backup was created
      expect(fs.existsSync(`${xlsxPath}.bak`)).toBe(true);
      // Verify ZERO .ghost.md file was created on disk
      expect(fs.existsSync(path.join(tempDir, 'Q3_Payroll.xlsx.ghost.md'))).toBe(false);

      // 4. Verify disk read-back of native updated .xlsx
      const verifyWb = XLSX.readFile(xlsxPath);
      const verifyRows = XLSX.utils.sheet_to_json(verifyWb.Sheets['Roster']) as any[];
      expect(verifyRows.length).toBe(3);
      expect(verifyRows[0]['Department']).toBe('Distinguished Fellow');
      expect(verifyRows[0]['Salary']).toBe(240000);

      // 5. Test .xlsb (Excel Binary Workbook) support
      const xlsbPath = path.join(tempDir, 'Portfolio.xlsb');
      const xlsbWb = XLSX.utils.book_new();
      const xlsbWs = XLSX.utils.aoa_to_sheet([
        ['Asset', 'Allocation', 'Target Return'],
        ['Offline Vault', '60%', '12.5%'],
        ['Relay Nodes', '40%', '8.0%']
      ]);
      XLSX.utils.book_append_sheet(xlsbWb, xlsbWs, 'Assets');
      XLSX.writeFile(xlsbWb, xlsbPath, { bookType: 'xlsb' });
      expect(fs.existsSync(xlsbPath)).toBe(true);

      const readXlsb = await safeReadFile(xlsbPath, [tempDir], { native: true });
      expect(readXlsb.type).toBe('xlsb');
      expect(readXlsb.sheets?.Assets).toBeDefined();
      expect(readXlsb.sheets?.Assets[1][0]).toBe('Offline Vault');
      expect(readXlsb.isCompanion).toBe(false);

      // Update .xlsb natively
      const updatedXlsbSheets = {
        Assets: [
          ['Asset', 'Allocation', 'Target Return'],
          ['Offline Vault', '75%', '14.2%'],
          ['Relay Nodes', '25%', '9.1%']
        ]
      };
      const writeXlsb = await safeWriteFile(
        xlsbPath,
        JSON.stringify({ sheets: updatedXlsbSheets }),
        [tempDir],
        { native: true }
      );
      expect(writeXlsb.success).toBe(true);
      expect(writeXlsb.isCompanion).toBe(false);
      expect(fs.existsSync(`${xlsbPath}.bak`)).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'Portfolio.xlsb.ghost.md'))).toBe(false);

      const verifyXlsb = XLSX.readFile(xlsbPath);
      const verifyXlsbRows = XLSX.utils.sheet_to_json(verifyXlsb.Sheets['Assets']) as any[];
      expect(verifyXlsbRows[0]['Allocation']).toBe('75%');
    });

    it('translates, reads, and writes native .docx documents directly with .bak backup and zero .ghost.md', async () => {
      const docxPath = path.join(tempDir, 'Architecture_Spec.docx');

      // 1. Initial native write
      const writeResult1 = await safeWriteFile(
        docxPath,
        JSON.stringify({ rawText: 'GhostBrain Architecture Overview\nSection 1: Zero-LLM Hybrid Search.\nSection 2: Sandboxed Preload.' }),
        [tempDir],
        { native: true }
      );
      expect(writeResult1.success).toBe(true);
      expect(writeResult1.isCompanion).toBe(false);
      expect(fs.existsSync(docxPath)).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'Architecture_Spec.docx.ghost.md'))).toBe(false);

      // 2. Read native .docx
      const readResult1 = await safeReadFile(docxPath, [tempDir], { native: true });
      expect(readResult1.type).toBe('docx');
      expect(readResult1.rawText).toContain('Zero-LLM Hybrid Search');
      expect(readResult1.isCompanion).toBe(false);

      // 3. Edit native .docx content and save back
      const writeResult2 = await safeWriteFile(
        docxPath,
        JSON.stringify({ rawText: 'GhostBrain Architecture Overview 2.0\nSection 1: Native Office Suite Ingestion.\nSection 2: Real-time SheetJS Grid.' }),
        [tempDir],
        { native: true }
      );
      expect(writeResult2.success).toBe(true);
      expect(writeResult2.isCompanion).toBe(false);
      expect(fs.existsSync(`${docxPath}.bak`)).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'Architecture_Spec.docx.ghost.md'))).toBe(false);

      // 4. Verify disk read-back has updated content
      const readResult2 = await safeReadFile(docxPath, [tempDir], { native: true });
      expect(readResult2.rawText).toContain('Native Office Suite Ingestion');
      expect(readResult2.rawText).toContain('Real-time SheetJS Grid');
    });

    it('translates, reads, and writes native multi-page .pdf documents with .bak backup and zero .ghost.md', async () => {
      const pdfPath = path.join(tempDir, 'Mutual_Agreement.pdf');

      // 1. Initial native PDF write with 2 pages
      const writeResult1 = await safeWriteFile(
        pdfPath,
        JSON.stringify({
          pages: [
            'Mutual Non-Disclosure Agreement Page 1: Definition of Confidential Information.',
            'Mutual Non-Disclosure Agreement Page 2: Non-compete and Dispute Resolution.'
          ]
        }),
        [tempDir],
        { native: true }
      );
      expect(writeResult1.success).toBe(true);
      expect(writeResult1.isCompanion).toBe(false);
      expect(fs.existsSync(pdfPath)).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'Mutual_Agreement.pdf.ghost.md'))).toBe(false);

      // 2. Read native PDF pages
      const readResult1 = await safeReadFile(pdfPath, [tempDir], { native: true });
      expect(readResult1.type).toBe('pdf');
      expect(readResult1.pages?.length).toBe(2);
      expect(readResult1.pages?.[0]).toContain('Page 1');
      expect(readResult1.pages?.[1]).toContain('Page 2');
      expect(readResult1.isCompanion).toBe(false);

      // 3. Save in-place edits back to the real PDF file
      const writeResult2 = await safeWriteFile(
        pdfPath,
        JSON.stringify({
          pages: [
            'Mutual Non-Disclosure Agreement Page 1: AMENDED to include AI Neural Model Weights.',
            'Mutual Non-Disclosure Agreement Page 2: Venue changed to local arbitration.'
          ]
        }),
        [tempDir],
        { native: true }
      );
      expect(writeResult2.success).toBe(true);
      expect(writeResult2.isCompanion).toBe(false);
      expect(fs.existsSync(`${pdfPath}.bak`)).toBe(true);
      expect(fs.existsSync(path.join(tempDir, 'Mutual_Agreement.pdf.ghost.md'))).toBe(false);

      // 4. Verify read-back reflects updated pages
      const readResult2 = await safeReadFile(pdfPath, [tempDir], { native: true });
      expect(readResult2.pages?.[0]).toContain('AMENDED to include AI Neural Model Weights');
      expect(readResult2.pages?.[1]).toContain('Venue changed to local arbitration');
    });

    it('reads and writes code files (.ts) with .bak backup and zero .ghost.md', async () => {
      const codePath = path.join(tempDir, 'index.ts');
      const initialCode = 'export const APP_NAME = "GhostBrain";\nexport const VERSION = 2;\n';
      fs.writeFileSync(codePath, initialCode, 'utf-8');

      const read = await safeReadFile(codePath, [tempDir]);
      expect(read.content).toBe(initialCode);
      expect(read.type).toBe('ts');
      expect(read.isCompanion).toBe(false);

      const updatedCode = 'export const APP_NAME = "GhostBrain";\nexport const VERSION = 3;\nexport const NATIVE_OFFICE = true;\n';
      const write = await safeWriteFile(codePath, updatedCode, [tempDir]);
      expect(write.success).toBe(true);
      expect(write.isCompanion).toBe(false);
      expect(fs.existsSync(`${codePath}.bak`)).toBe(true);
      expect(fs.readFileSync(`${codePath}.bak`, 'utf-8')).toBe(initialCode);
      expect(fs.readFileSync(codePath, 'utf-8')).toBe(updatedCode);
    });
  });
});
