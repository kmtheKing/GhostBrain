import path from 'path';

const GENERIC_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'what', 'where', 'when', 'how', 'why', 'who', 'whom', 'whose', 'which',
  'can', 'could', 'would', 'should', 'will', 'shall', 'may', 'might', 'must', 'you', 'your', 'yours', 'are', 'was',
  'were', 'been', 'being', 'have', 'has', 'had', 'having', 'does', 'did', 'doing', 'from', 'into', 'unto', 'upon',
  'about', 'above', 'below', 'under', 'over', 'between', 'among', 'through', 'during', 'before', 'after', 'since',
  'until', 'while', 'because', 'although', 'though', 'unless', 'some', 'any', 'more', 'most', 'other', 'such', 'only',
  'own', 'same', 'than', 'too', 'very', 'just', 'now', 'here', 'there', 'then', 'also', 'well', 'please', 'tell',
  'explain', 'write', 'make', 'give', 'show', 'help', 'need', 'want', 'like', 'know', 'think', 'hello', 'hey', 'hi',
  'greetings', 'yes', 'yeah', 'yep', 'nope', 'sure', 'okay', 'thanks', 'thank', 'much', 'many', 'long', 'list',
  'find', 'look', 'check', 'say', 'says', 'mention', 'mentioned', 'according', 'based', 'turn', 'draft', 'compose',
  'reply', 'email', 'message', 'note', 'short', 'brief', 'polite', 'quick', 'concise', 'professional', 'summary',
  'summarize', 'summarise', 'overview', 'checklist', 'action', 'items', 'item', 'across', 'between', 'compare',
  'our', 'their', 'they', 'them', 'its', 'use', 'used', 'using', 'get', 'got', 'all', 'one', 'two', 'three', 'first'
]);

/**
 * Container / entity words that identify *which document* to open, NOT the focal fact being asked.
 * Distinguishing these prevents false-positive matches on unanswerable trap questions like:
 * "What is our dental deductible in the HR policy?" -> focal tokens = ['dental', 'deductible'].
 */
const CONTAINER_WORDS = new Set([
  'policy', 'policies', 'contract', 'contracts', 'agreement', 'agreements', 'sow', 'statement', 'work',
  'invoice', 'invoices', 'bill', 'document', 'documents', 'doc', 'docs', 'file', 'files', 'folder',
  'workspace', 'vault', 'notes', 'meeting', 'kickoff', 'timeline', 'schedule', 'spreadsheet', 'csv',
  'table', 'client', 'project', 'proposal', 'brief', 'report', 'handbook', 'manual', 'guide', 'plan',
  'clause', 'clauses', 'section', 'sections', 'page', 'northstar', 'beacon', 'beaconhealth', 'company',
  'hr', 'employee', 'office', 'freelance', 'vendor', 'studio', 'pdf', 'docx', 'xlsx', 'md', 'txt'
]);

const OFFICE_SYNONYMS = {
  penalty: ['fee', 'late', 'overdue', 'interest', 'charge', 'compound'],
  penalties: ['fee', 'late', 'overdue', 'interest', 'charge'],
  fee: ['penalty', 'charge', 'cost', 'rate', 'kill'],
  late: ['overdue', 'penalty', 'interest', 'delinquent'],
  overdue: ['late', 'penalty', 'interest', 'unpaid'],
  wire: ['ach', 'routing', 'bank', 'remittance', 'transfer', 'payment', 'account'],
  ach: ['wire', 'routing', 'bank', 'remittance', 'transfer', 'payment'],
  routing: ['ach', 'wire', 'bank', 'account', 'remittance'],
  owner: ['ownership', 'owns', 'intellectual', 'property', 'rights', 'ip', 'assign', 'assigned', 'lead'],
  owns: ['owner', 'ownership', 'intellectual', 'property', 'rights', 'ip', 'assign', 'assigned'],
  ownership: ['owner', 'owns', 'intellectual', 'property', 'rights', 'ip', 'title'],
  deadline: ['due', 'date', 'target', 'milestone', 'cutoff', 'delivery', 'by', 'schedule'],
  deadlines: ['due', 'dates', 'target', 'milestone', 'delivery', 'schedule'],
  due: ['deadline', 'date', 'payable', 'net', 'target'],
  kill: ['termination', 'terminate', 'cancel', 'cancellation'],
  termination: ['terminate', 'kill', 'cancel', 'cancellation', 'notice'],
  terminate: ['termination', 'kill', 'cancel', 'notice'],
  cancel: ['cancellation', 'termination', 'terminate', 'kill'],
  retainer: ['deposit', 'upfront', 'advance', 'initial'],
  refund: ['refundable', 'reimburse', 'reimbursement', 'credit', 'return'],
  refundable: ['refund', 'non-refundable', 'reimburse', 'return'],
  reimburse: ['reimbursement', 'expense', 'receipt', 'refund'],
  reimbursement: ['reimburse', 'expense', 'receipt', 'allowance', 'stipend'],
  expense: ['expenses', 'reimbursement', 'receipt', 'stipend', 'allowance', 'meal', 'travel'],
  pto: ['vacation', 'leave', 'time', 'holiday', 'sick'],
  receipt: ['receipts', 'expense', 'reimbursement', 'threshold'],
  total: ['amount', 'balance', 'subtotal', 'sum', 'grand', 'due'],
  amount: ['total', 'balance', 'cost', 'price', 'rate', 'budget'],
  budget: ['amount', 'cost', 'total', 'cap', 'price', 'fee'],
  contact: ['email', 'name', 'lead', 'manager', 'sponsor', 'owner', 'signed'],
  hourly: ['hour', 'rate', 'overage'],
  rate: ['hourly', 'fee', 'price', 'cost', 'overage']
};

function tokenizeLower(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/\[s\d+\]/g, ' ')
    .replace(/[^\w\s-]/g, ' ')
    .split(/[\s]+/)
    .flatMap((t) => (t.includes('-') ? [t, ...t.split('-')] : [t]))
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

function tokenMatchesText(token, haystackWords, haystackRaw) {
  const candidates = [token, ...(OFFICE_SYNONYMS[token] || [])];
  for (const cand of candidates) {
    if (cand.length <= 2) {
      if (haystackWords.has(cand)) return true;
      continue;
    }
    const stem = cand.length >= 5 ? cand.slice(0, 5) : cand;
    if (haystackWords.has(cand)) return true;
    for (const w of haystackWords) {
      if (w === cand) return true;
      if (stem.length >= 4 && w.startsWith(stem)) return true;
      if (w.length >= 4 && cand.startsWith(w) && Math.abs(w.length - cand.length) <= 3) return true;
    }
    if (cand.length >= 4 && haystackRaw.includes(cand)) return true;
  }
  return false;
}

/**
 * Evaluates a 3-state confidence gate over retrieved chunks:
 * - SUPPORTED: Strong focal term match or explicit document summary/draft with retrieved text
 * - PARTIAL: Some focal evidence exists, but coverage is incomplete
 * - ABSTAIN: No relevant evidence for focal attribute terms (prevents hallucination on trap questions)
 */
export function evaluateConfidenceGate(rawQuery, hits = [], options = {}) {
  const intent = options.intent || 'DOC_QA';
  if (!Array.isArray(hits) || hits.length === 0) {
    return {
      state: 'ABSTAIN',
      hits: [],
      specificTokens: [],
      matchedSpecificTokens: []
    };
  }

  const qLower = (rawQuery || '').toLowerCase();
  const isBroadSummaryOrDraft =
    intent === 'DOC_DRAFT' ||
    /\b(?:summarize|summarise|overview|recap|key\s+takeaways?|action\s+items?|next\s+steps?|highlights?|checklist|main\s+points?)\b/i.test(qLower);

  // Extract focal (attribute) tokens by stripping stopwords and generic container/entity nouns
  const rawTokens = tokenizeLower(qLower).filter((t) => {
    if (t.length < 2) return false;
    if (/^\d+$/.test(t)) return true;
    if (GENERIC_STOPWORDS.has(t)) return false;
    return true;
  });

  // Remove filenames' extensions/names from focal tokens so "policy" or "HR_Policy.md" doesn't mask "dental deductible"
  const filenameTokens = new Set();
  const fileMatches = qLower.match(/[a-z0-9_.-]+\.[a-z0-9]{2,5}/g) || [];
  for (const fm of fileMatches) {
    for (const part of tokenizeLower(fm.replace(/\.[a-z0-9]{2,5}$/, ''))) {
      filenameTokens.add(part);
    }
  }

  const docIdTokens = new Set();
  const docIdMatches = qLower.match(/\b[a-z]{2,6}-\d{2,}\b/gi) || [];
  for (const id of docIdMatches) {
    for (const part of tokenizeLower(id)) {
      docIdTokens.add(part);
    }
  }

  const specificTokens = Array.from(
    new Set(
      rawTokens.filter((t) => {
        if (CONTAINER_WORDS.has(t)) return false;
        if (filenameTokens.has(t)) return false;
        if (docIdTokens.has(t)) return false;
        return t.length >= 3 || t === 'ip' || /^\d+$/.test(t);
      })
    )
  );

  // Extract interrogative subject phrase (e.g. "What Bitcoin wallet address should...", "How many equity stock options does...")
  // If a question explicitly asks for a noun phrase and ZERO tokens from that phrase exist in any retrieved chunk, ABSTAIN.
  const interrogativeMatch = qLower.match(
    /\b(?:what(?:\s+is|\s+are|\s+was|\s+were|\s+our|\s+the|\s+a|\s+an)*|how\s+many|how\s+much)\s+([a-z0-9\s-]{3,48}?)(?=\s+(?:is|are|was|were|do|does|did|should|can|could|will|would|for|in|on|at|from|of|to|with|according|under)\b|[?.!]|$)/i
  );
  const subjectPhraseTokens = interrogativeMatch
    ? Array.from(
        new Set(
          tokenizeLower(interrogativeMatch[1]).filter(
            (t) =>
              t.length >= 3 &&
              !GENERIC_STOPWORDS.has(t) &&
              !CONTAINER_WORDS.has(t) &&
              !filenameTokens.has(t) &&
              !docIdTokens.has(t) &&
              !['our', 'the', 'any', 'new', 'per', 'date', 'rate', 'days', 'total', 'amount', 'number'].includes(t)
          )
        )
      )
    : [];

  // Check each hit for focal token matches
  const hitAnalysis = hits.map((hit) => {
    const rawHay = `${hit.fileName || ''} ${hit.headingPath || ''} ${hit.text || ''}`.toLowerCase();
    const hayWords = new Set(tokenizeLower(rawHay));
    const matched = specificTokens.filter((tok) => tokenMatchesText(tok, hayWords, rawHay));
    const subjectMatched = subjectPhraseTokens.filter((tok) => tokenMatchesText(tok, hayWords, rawHay));
    return { hit, matched, subjectMatched };
  });

  const allMatchedSet = new Set();
  const allSubjectMatchedSet = new Set();
  for (const entry of hitAnalysis) {
    for (const m of entry.matched) allMatchedSet.add(m);
    for (const sm of entry.subjectMatched) allSubjectMatchedSet.add(sm);
  }
  const matchedSpecificTokens = specificTokens.filter((t) => allMatchedSet.has(t));

  // Interrogative Subject-Phrase Abstention Gate (e.g. "dental insurance deductible", "bitcoin wallet address", "equity stock options")
  if (!isBroadSummaryOrDraft && subjectPhraseTokens.length >= 2 && allSubjectMatchedSet.size === 0) {
    return {
      state: 'ABSTAIN',
      hits: [],
      specificTokens,
      matchedSpecificTokens: []
    };
  }

  // Case 1: Broad summary or draft query over selected/matched docs
  if (isBroadSummaryOrDraft && (specificTokens.length === 0 || matchedSpecificTokens.length > 0)) {
    const topHits = hits.slice(0, 4).map((h, i) => ({ ...h, tag: `[S${i + 1}]` }));
    return {
      state: 'SUPPORTED',
      hits: topHits,
      specificTokens,
      matchedSpecificTokens
    };
  }

  // Case 2: No specific attribute tokens left (e.g., "list the invoice details")
  if (specificTokens.length === 0) {
    const topHits = hits.slice(0, 4).map((h, i) => ({ ...h, tag: `[S${i + 1}]` }));
    return {
      state: topHits.length > 0 ? 'SUPPORTED' : 'ABSTAIN',
      hits: topHits,
      specificTokens,
      matchedSpecificTokens
    };
  }

  // Case 3: Zero focal tokens matched -> deterministic ABSTAIN
  if (matchedSpecificTokens.length === 0) {
    return {
      state: 'ABSTAIN',
      hits: [],
      specificTokens,
      matchedSpecificTokens: []
    };
  }

  const coverage = matchedSpecificTokens.length / specificTokens.length;

  // Keep strongly relevant hits first, capped at 4 for small-model precision
  const sortedMatched = hitAnalysis
    .filter((entry) => entry.matched.length > 0 || entry.hit.isPinned)
    .sort((a, b) => {
      if (b.matched.length !== a.matched.length) return b.matched.length - a.matched.length;
      return (b.hit.rrfScore || 0) - (a.hit.rrfScore || 0);
    })
    .slice(0, 4)
    .map((entry, idx) => ({ ...entry.hit, tag: `[S${idx + 1}]` }));

  // Check if rare/distinctive entity terms (like "dental", "bitcoin", "equity", "stock", "lunar") are ALL missing
  const hasHighSignalUnmatchedTrap =
    specificTokens.length >= 2 &&
    coverage < 0.34 &&
    !hitAnalysis.some((e) => e.matched.length >= 2);

  if (hasHighSignalUnmatchedTrap) {
    return {
      state: 'ABSTAIN',
      hits: [],
      specificTokens,
      matchedSpecificTokens
    };
  }

  const state = coverage >= 0.5 || matchedSpecificTokens.length >= 2 ? 'SUPPORTED' : 'PARTIAL';
  return {
    state,
    hits: sortedMatched,
    specificTokens,
    matchedSpecificTokens
  };
}

/**
 * Formats retrieved top-4 chunks into a compact, clean [S1]-[S4] evidence block.
 */
export function formatCompactSourceBlock(hits = []) {
  return (hits || [])
    .slice(0, 4)
    .map((h, idx) => {
      const tag = `[S${idx + 1}]`;
      const name = h.fileName || (h.docPath ? path.basename(h.docPath) : 'document');
      const loc = h.sectionOrPage || h.headingPath || '';
      const header = loc ? `${tag} ${name} — ${loc}` : `${tag} ${name}`;
      const body = String(h.text || '').trim().slice(0, 1800);
      return `${header}\n${body}`;
    })
    .join('\n\n');
}

export const GHOSTBRAIN_APP_KNOWLEDGE = `GhostBrain v0.1.2 — Official Product Guide (A to Z)

0. Left Sidebar Navigation (2 Categories):
- Workspace:
  * Assistant: Local chat with inline clickable [S1]-[S4] citations, Focus Pinning (This File vs All Folders), and 4 Office Action Chips (Summarize, Deadlines, Spot risks, Draft email).
  * Knowledge & Documents: Watched folders, document library, .docx/.xlsx/.pdf/.md viewer, and safe .bak edits.
  * Activities: Full persisted log of documents indexed, documents modified, searches, AI model changes, and system/device events with category filters.
- System:
  * AI Models: Hardware detection and Mid / High / Max local model downloads.
  * Paired Devices: Connect My Phone QR/code pairing, Device Approval, active/inactive/revoked history, and phone-captured notes.
  * Privacy: Live local stats, offline architecture, Remote Connectivity Service explanation, and full offline Privacy Policy.
  * Settings: General, Appearance (Light / Dark / System), License & Plan, and Advanced controls.

1. 100% Offline Local AI & Search:
- Runs completely offline with local hybrid search (<20ms) combining BM25 keyword search and vector search.
- Supports local Qwen3.5 models across four hardware tiers: Search Only (instant search with zero LLM needed), Mid (2B), High (4B), and Max (9B), managed under System > AI Models.
- Automatically keeps a guaranteed 2 GB OS RAM reserve free for Windows and offers a Force CPU-Only toggle in Settings > Advanced.

2. Knowledge, Documents & Activities:
- Open Workspace > Knowledge & Documents and add folders using the folder picker or drag-and-drop.
- Documents are indexed locally into a SQLite database stored under %APPDATA%\\GhostBrain\\data\\brain.sqlite, protected by your Windows login permissions and full-disk encryption such as BitLocker (your license key and relay private keys are encrypted with Windows DPAPI safeStorage).
- Zero cloud uploads and zero telemetry. Removing a folder from GhostBrain never deletes your original files on disk.
- Review every indexed document, edit, search, AI model change, and system/device event in Workspace > Activities with category filters.

3. Chat, Citations & Focus Pinning:
- Grounded answers include inline clickable [S1]-[S4] citation badges that open and highlight the exact matching passage.
- Use Focus Pinning to switch between This File (focus on the open document) and All Folders.
- Use the 4 one-click Office Action Chips: Summarize, Deadlines, Spot risks, and Draft email.

4. Document Studio & Safe Backups:
- View and edit .docx, .xlsx, .pdf, and .md files directly inside Workspace > Knowledge & Documents.
- Built-in "• Unsaved" change guard and Ctrl+S save shortcut protect against accidental data loss.
- Every save uses atomic temporary writes and creates an automatic sibling .bak backup right beside the original file before edits so you can always roll back safely.

5. Connect My Phone (/remote):
- Open System > Paired Devices and scan the QR code or enter the 8-character code at ghostbrain.kamalmoayed.workers.dev/remote.
- Traffic uses end-to-end encryption (X25519 + AES-256-GCM) through the blind Remote Connectivity Service, which stores zero files and zero chats.
- Supports Send Note to PC (saves Quick-Note-*.md straight into your watched folder) and instant Device Approval or Revoke.

6. Privacy, Settings & Licensing:
- Open System > Privacy for live local stats, the offline architecture overview, the Remote Connectivity Service explanation, and the full offline Privacy Policy.
- Settings covers General, Appearance (Light / Dark / System), License & Plan, and Advanced (Reset Application Data to return cleanly to the Welcome Setup Wizard).
- License tiers: Free Starter (1 watched folder free forever), Personal Pro, Cloud+, and Clinic Air-Gap.
- After purchasing, claim your license key at ghostbrain.kamalmoayed.workers.dev/claim or recover it using your receipt Payment ID. License activation works 100% offline.`;

/**
 * Generates a concise, accurate, offline-safe answer for APP_HELP queries when no local LLM is active.
 */
export function buildAppHelpResponse(rawQuery = '') {
  const q = String(rawQuery || '').toLowerCase();

  if (/\b(?:phone|mobile|pair|connect|qr|remote|quick-note|send\s+note|device\s+approval|revoke)\b/.test(q)) {
    return (
      'You can link your phone securely using **Connect My Phone**:\n' +
      '- Open **Devices & Connections** (Paired Devices) and generate a QR code or 8-character pairing code.\n' +
      '- Scan the QR code or visit `ghostbrain.kamalmoayed.workers.dev/remote` and enter the code.\n' +
      '- Confirm the request with instant **Device Approval** (you can revoke any device immediately from the same list).\n' +
      '- Messages travel with end-to-end encryption (**X25519 + AES-256-GCM**) over the blind **Remote Connectivity Service**, which stores zero files and zero chats.\n' +
      '- Use **Send Note to PC** on your phone to save `Quick-Note-*.md` directly into your watched folder.'
    );
  }

  if (/\b(?:backup|\.bak|save|unsaved|ctrl\+s|edit|studio|docx|xlsx|pdf)\b/.test(q)) {
    return (
      'GhostBrain protects every edit inside the **Document Studio**:\n' +
      '- View and edit `.docx`, `.xlsx`, `.pdf`, and `.md` files directly with an `• Unsaved` change guard and `Ctrl+S` save shortcut.\n' +
      '- Before writing changes, GhostBrain automatically saves a **`.bak` backup** right beside your original file.\n' +
      '- Saves are written atomically via a temporary file in the same folder so open or locked files never corrupt your original document.'
    );
  }

  if (/\b(?:licen[sc]e|claim|recover|payment\s+id|pricing|plan|upgrade|free\s+starter|personal\s+pro|cloud\+|clinic)\b/.test(q)) {
    return (
      'GhostBrain licensing works **100% offline**:\n' +
      '- **Free Starter:** 1 watched folder, free forever.\n' +
      '- **Paid plans:** Personal Pro, Cloud+, and Clinic Air-Gap.\n' +
      '- **Claim or recover your key:** Visit `ghostbrain.kamalmoayed.workers.dev/claim` after purchase, or recover it with your receipt **Payment ID**.\n' +
      '- **Activate offline:** Paste your `GB1` key under **Settings → License & Plan** — no internet check required.'
    );
  }

  if (/\b(?:without\s+internet|offline|online|local|privacy|private|telemetry|cloud|where\s+(?:are|is)\s+(?:my\s+)?(?:files|data|folders|index|database|sqlite|models?|chats?)|appdata|stored|saved)\b/.test(q)) {
    return (
      'Yes — GhostBrain works **100% offline** with zero cloud uploads and zero telemetry:\n' +
      '- **Storage location:** Your local SQLite index (`%APPDATA%\\GhostBrain\\data\\brain.sqlite`) and app data live on your drive, protected by your Windows login permissions and disk encryption (such as **BitLocker**). Your license key and relay private keys are encrypted using Windows DPAPI (`safeStorage`).\n' +
      '- **Your original files** stay right in your chosen folders and are never uploaded or deleted when you remove a folder from GhostBrain.\n' +
      '- **Phone relay privacy:** Only when you enable **Connect My Phone**, encrypted **X25519 + AES-256-GCM** packets pass through the blind **Remote Connectivity Service**, which stores zero files or chats.\n' +
      '- Read the full offline Privacy Policy anytime in **System → Privacy**.'
    );
  }

  if (/\b(?:tier|hardware|ram|cpu|gpu|model|qwen|search[\s-]?only|force\s+cpu)\b/.test(q)) {
    return (
      'GhostBrain automatically picks the safest local AI tier for your PC:\n' +
      '- **Search Only:** Instant local hybrid search (<20ms) with zero LLM memory needed.\n' +
      '- **Mid (`Qwen3.5` 2B), High (`Qwen3.5` 4B), Max (`Qwen3.5` 9B):** Full offline AI answers matched to your RAM and GPU.\n' +
      '- Keeps a guaranteed **2 GB OS RAM reserve** free for Windows at all times.\n' +
      '- You can switch models under **System → AI Models** or toggle **Force CPU-Only** under **Settings → Advanced**.'
    );
  }

  if (/\b(?:citation|pin|this\s+file|all\s+folders|chip|summarize|deadlines|spot\s+risks|draft\s+email|folder|add|drag)\b/.test(q)) {
    return (
      'Here is how GhostBrain helps you work with your documents:\n' +
      '- **Knowledge & Documents:** Add folders via the folder picker or drag-and-drop; GhostBrain indexes them locally under `%APPDATA%\\GhostBrain\\data\\brain.sqlite`.\n' +
      '- **Clickable Citations:** Answers include inline `[S1]`–`[S4]` badges that jump straight to and highlight the exact source passage.\n' +
      '- **Focus Pinning:** Toggle between **This File** (the open document) and **All Folders**.\n' +
      '- **Office Action Chips:** One-click shortcuts for **Summarize**, **Deadlines**, **Spot risks**, and **Draft email**.'
    );
  }

  if (/\b(?:reset|settings|appearance|theme|dark|light|system|advanced)\b/.test(q)) {
    return (
      'Everything is organized under **Settings**:\n' +
      '- **General**, **Appearance** (Light / Dark / System), **AI & Performance**, **Knowledge & Indexing**, **Devices & Connections** (active/inactive/revoked history + phone-captured notes), **Privacy & Security**, **License & Plan**, and **Advanced**.\n' +
      '- To start fresh, open **Settings → Advanced → Reset Application Data** to clear indexes/history and return cleanly to the Welcome Setup Wizard (your original files and downloaded models stay safe).'
    );
  }

  return (
    'GhostBrain is your **100% offline local AI workspace** on Windows, organized into **2 sidebar categories**:\n' +
    '- **Workspace:**\n' +
    '  - **Assistant:** Local chat with clickable `[S1]`–`[S4]` citations, **Focus Pinning** (`This File` vs `All Folders`), and 4 **Office Action Chips** (`Summarize`, `Deadlines`, `Spot risks`, `Draft email`).\n' +
    '  - **Knowledge & Documents:** Watched folders (picker or drag-and-drop), local SQLite index under `%APPDATA%\\GhostBrain\\data\\brain.sqlite` (protected by your Windows login / BitLocker; DPAPI `safeStorage` protects license & relay keys), `.docx`/`.xlsx`/`.pdf`/`.md` viewer, `• Unsaved` guard, `Ctrl+S`, and automatic sibling `.bak` backups before edits.\n' +
    '  - **Activities:** Persisted log of documents indexed, documents modified, searches, AI model changes, and system/device events with category filters.\n' +
    '- **System:**\n' +
    '  - **AI Models:** Hardware detection and `Search Only` / `Mid` (2B) / `High` (4B) / `Max` (9B) downloads with a guaranteed **2 GB OS RAM** reserve.\n' +
    '  - **Paired Devices:** **Connect My Phone** QR/8-character code pairing at `ghostbrain.kamalmoayed.workers.dev/remote` (`X25519` + `AES-256-GCM`), **Send Note to PC** (`Quick-Note-*.md`), **Device Approval** / Revoke, and phone-captured notes.\n' +
    '  - **Privacy:** Live local stats, offline architecture, blind **Remote Connectivity Service** explanation, and full offline Privacy Policy.\n' +
    '  - **Settings:** General, Appearance (Light / Dark / System), License & Plan (`Free Starter` 1 folder free forever, `Personal Pro`, `Cloud+`, `Clinic Air-Gap`; claim or recover at `ghostbrain.kamalmoayed.workers.dev/claim`), and Advanced (`Force CPU-Only`, `Reset Application Data`).'
  );
}

/**
 * Distilled, high-precision system prompt tuned specifically for 2B-4B CPU models (Qwen3.5-2B / 4B).
 */
export function buildCompactSystemPrompt({ intent = 'DOC_QA', hits = [], memoryPreamble = '', confidenceState = 'SUPPORTED' } = {}) {
  const mem = memoryPreamble ? `${memoryPreamble.trim()}\n\n` : '';
  const baseIdentity =
    'You are GhostBrain, a private offline desktop assistant on the user\'s PC. ' +
    'You have no internet access. Address the user as "you". ' +
    'Never mention internal file conversion or invent random facts.';

  if (intent === 'APP_HELP') {
    return (
      `${mem}${baseIdentity}\n` +
      'The user is asking about GhostBrain itself (features, how-to, privacy, phone pairing, backups, settings, hardware tiers, or licensing).\n' +
      'Answer directly, accurately, and concisely in second person ("you") using ONLY the official product guide below.\n' +
      '- Sentence 1: give the direct answer immediately, followed by concise bullet points if helpful.\n' +
      '- Do NOT cite [S1]-[S4], do NOT say you cannot find it in selected files, and do NOT invent unmentioned features.\n\n' +
      `OFFICIAL GHOSTBRAIN PRODUCT GUIDE:\n${GHOSTBRAIN_APP_KNOWLEDGE}`
    );
  }

  if (intent === 'CHITCHAT') {
    return (
      `${mem}${baseIdentity}\n` +
      'Reply warmly, briefly, and naturally in 1-2 sentences. Do not mention workspace files, excerpts, or [S1] citations.'
    );
  }

  if (confidenceState === 'ABSTAIN' || !hits || hits.length === 0) {
    return (
      `${mem}${baseIdentity}\n` +
      'No supporting passage was found in the selected files for this question.\n' +
      'Reply clearly: "I couldn\'t find that in your selected files." ' +
      'Do NOT guess, estimate, or invent any numbers, policies, or clauses.'
    );
  }

  const sources = formatCompactSourceBlock(hits);

  if (intent === 'DOC_DRAFT') {
    return (
      `${mem}${baseIdentity}\n` +
      'Draft an office-ready message, email, reply, or checklist using ONLY facts in the sources below.\n' +
      '- Start directly with the draft (Subject line if it is an email).\n' +
      '- Address emails/messages to the recipient or client ("To" / "Bill To"), never to the sender ("From").\n' +
      '- Keep it concise, polite, and practical for an office or freelancer.\n' +
      '- Cite factual numbers, dates, or clauses inline with [S1]-[S4].\n' +
      '- Never invent details absent from the sources.\n\n' +
      `SOURCES:\n${sources}`
    );
  }

  const partialNote =
    confidenceState === 'PARTIAL'
      ? '- Evidence is partial: state clearly what IS found and briefly note what is missing from the selected files.\n'
      : '';

  return (
    `${mem}${baseIdentity}\n` +
    'Answer ONLY using the sources below. Follow these rules strictly:\n' +
    '- Sentence 1: give the direct answer immediately.\n' +
    '- Then use concise bullet points if there are multiple facts, dates, or amounts.\n' +
    '- Attach inline source tags like [S1], [S2] directly to factual claims.\n' +
    '- Quote exact dollar amounts, percentages, dates, and names verbatim from the sources.\n' +
    '- If the specific detail asked for is NOT in the sources, say: "I couldn\'t find that in your selected files."\n' +
    partialNote +
    `\nSOURCES:\n${sources}`
  );
}

/**
 * Defensive streaming stripper for any leaked <think>...</think> tags emitted by Qwen3 / Qwen3.5.
 * Buffers only the minimal tag prefix so visible tokens stream immediately to the user.
 */
export function createThinkTagStripper(onVisibleChunk) {
  const OPEN_TAG = '<think>';
  const CLOSE_TAG = '</think>';
  let inThink = false;
  let pending = '';
  let visibleText = '';
  let hiddenChars = 0;
  let trimmedLeadingAfterThink = false;

  const emit = (text) => {
    if (!text) return;
    let out = text;
    if (!trimmedLeadingAfterThink && !visibleText) {
      out = out.replace(/^\s+/, '');
      if (out) trimmedLeadingAfterThink = true;
    }
    if (!out) return;
    visibleText += out;
    if (typeof onVisibleChunk === 'function') {
      onVisibleChunk(out);
    }
  };

  const partialTagSuffixLength = (str, tag) => {
    const maxLen = Math.min(str.length, tag.length - 1);
    for (let len = maxLen; len > 0; len--) {
      if (tag.startsWith(str.slice(str.length - len).toLowerCase())) {
        return len;
      }
    }
    return 0;
  };

  return {
    push(chunk) {
      if (!chunk || typeof chunk !== 'string') return;
      pending += chunk;

      while (pending.length > 0) {
        const lower = pending.toLowerCase();
        if (inThink) {
          const closeIdx = lower.indexOf(CLOSE_TAG);
          if (closeIdx !== -1) {
            hiddenChars += closeIdx + CLOSE_TAG.length;
            pending = pending.slice(closeIdx + CLOSE_TAG.length);
            inThink = false;
            trimmedLeadingAfterThink = false;
            continue;
          }
          const keep = partialTagSuffixLength(pending, CLOSE_TAG);
          hiddenChars += pending.length - keep;
          pending = keep > 0 ? pending.slice(pending.length - keep) : '';
          break;
        } else {
          const openIdx = lower.indexOf(OPEN_TAG);
          if (openIdx !== -1) {
            if (openIdx > 0) emit(pending.slice(0, openIdx));
            hiddenChars += OPEN_TAG.length;
            pending = pending.slice(openIdx + OPEN_TAG.length);
            inThink = true;
            continue;
          }
          const keep = partialTagSuffixLength(pending, OPEN_TAG);
          const safeLen = pending.length - keep;
          if (safeLen > 0) {
            emit(pending.slice(0, safeLen));
            pending = keep > 0 ? pending.slice(safeLen) : '';
          }
          break;
        }
      }
    },

    flush() {
      if (inThink) {
        hiddenChars += pending.length;
        pending = '';
        inThink = false;
      } else if (pending) {
        emit(pending);
        pending = '';
      }
      return visibleText;
    },

    getVisibleText() {
      return visibleText;
    },

    getHiddenCharCount() {
      return hiddenChars;
    }
  };
}
