export type SiteRoute =
  | '/'
  | '/why-ghostbrain'
  | '/use-cases'
  | '/how-it-works'
  | '/docs'
  | '/hardware'
  | '/security'
  | '/download'
  | '/quickstart'
  | '/privacy'
  | '/terms'
  | '/refunds'
  | '/claim'
  | '/remote';

export const R2_INSTALLER_URL =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_INSTALLER_URL?.trim() ||
  'https://github.com/kmtheKing/GhostBrain/releases/download/v0.1.2/GhostBrain-Setup-0.1.2.exe';
export const R2_INSTALLER_FILENAME = 'GhostBrain-Setup-0.1.2.exe';
export const R2_INSTALLER_VERSION = '0.1.2';
export const R2_INSTALLER_SIZE_MB = '141.0 MB';
export const R2_INSTALLER_BYTES = '147,815,316 bytes';
export const R2_INSTALLER_SHA256 =
  'ea4e724812ade26225fc4bd498dc5f057bf8dc5e4e3a6a8e48a2f3b1028cc744';

export interface PlatformDownload {
  id: 'windows' | 'macos';
  name: string;
  architecture: string;
  status: 'available' | 'coming_soon';
  filename?: string;
  size?: string;
  sha256?: string;
  downloadUrl?: string;
}

export const PLATFORM_DOWNLOADS: PlatformDownload[] = [
  {
    id: 'windows',
    name: 'Windows 10 / 11',
    architecture: 'x64 (64-bit)',
    status: 'available',
    filename: R2_INSTALLER_FILENAME,
    size: R2_INSTALLER_SIZE_MB,
    sha256: R2_INSTALLER_SHA256,
    downloadUrl: R2_INSTALLER_URL,
  },
  {
    id: 'macos',
    name: 'macOS',
    architecture: 'Apple Silicon (M-series) & Intel',
    status: 'coming_soon',
  },
];

const viteEnv =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env ??
  {};

function safeExternalUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export const CHECKOUT_URLS = {
  personal:
    safeExternalUrl(viteEnv.VITE_DODO_CHECKOUT_PERSONAL) ||
    'https://checkout.dodopayments.com/buy/pdt_0NuY0NDGvDtId4Pet8V1F?quantity=1&redirect_url=https%3A%2F%2Fghostbrain.kamalmoayed.workers.dev%2Fclaim',
  cloudPlus:
    safeExternalUrl(viteEnv.VITE_DODO_CHECKOUT_CLOUD_PLUS) ||
    'https://checkout.dodopayments.com/buy/pdt_0NuY0MECWreWTFhtwLQLz?quantity=1&redirect_url=https%3A%2F%2Fghostbrain.kamalmoayed.workers.dev%2Fclaim',
  clinic: safeExternalUrl(viteEnv.VITE_DODO_CHECKOUT_CLINIC),
} as const;

export const DODO_SIGNER_URL =
  viteEnv.VITE_DODO_SIGNER_URL?.trim() ||
  'https://ghostbrain-dodo-signer.kamalmoayed.workers.dev';

export const ROUTE_META: Record<
  SiteRoute,
  { title: string; description: string; canonicalPath: string }
> = {
  '/': {
    title: 'GhostBrain — Private Offline AI Workspace for Your Local Files',
    description:
      'The privacy-first AI that lives on your Windows PC. Search, chat with, and edit local .docx, .xlsx, and .pdf files 100% offline with clickable source citations.',
    canonicalPath: '/',
  },
  '/why-ghostbrain': {
    title: 'Why GhostBrain? — Cloud AI vs. Windows Search vs. GhostBrain',
    description:
      'Cloud AI reads your secrets. Windows Search misses the answer. Compare GhostBrain side by side with cloud chatbots and built-in file search.',
    canonicalPath: '/why-ghostbrain',
  },
  '/use-cases': {
    title: 'Who It’s Built For — Legal, Clinics, Freelancers & Finance',
    description:
      'Real questions legal teams, medical clinics, freelancers, and finance operators solve privately on Windows with GhostBrain.',
    canonicalPath: '/use-cases',
  },
  '/how-it-works': {
    title: 'How GhostBrain Works — Local Indexing, Citations & Boundaries',
    description:
      'See how your PC becomes the brain: local folder allowlist, BLAKE3 + SQLite indexing, hybrid recall under 20 ms, and automatic sibling .bak backups.',
    canonicalPath: '/how-it-works',
  },
  '/docs': {
    title: 'Documentation & Guides — GhostBrain',
    description:
      'Step-by-step guides for installing GhostBrain on Windows, choosing AI models, editing safely with .bak backups, phone pairing, and offline licensing.',
    canonicalPath: '/docs',
  },
  '/hardware': {
    title: 'Hardware & RAM Guide — GhostBrain Offline Desktop AI',
    description:
      'See how GhostBrain auto-tunes its local engine to your system RAM (4 GB to 32 GB+) with a guaranteed 2,048 MB OS safety floor.',
    canonicalPath: '/hardware',
  },
  '/security': {
    title: 'Security & Privacy Architecture — GhostBrain',
    description:
      'Inspect GhostBrain’s local folder sandbox, air-gap lock, encrypted local index, and end-to-end encrypted mobile pairing.',
    canonicalPath: '/security',
  },
  '/download': {
    title: 'Download GhostBrain v0.1.2 — Offline Windows Installer',
    description:
      'Download GhostBrain-Setup-0.1.2.exe (141.0 MB), verify the SHA-256 checksum, check Windows requirements, and start free with 1 watched folder and unlimited local search.',
    canonicalPath: '/download',
  },
  '/quickstart': {
    title: 'Quickstart Guide — GhostBrain Desktop',
    description:
      'Get started with GhostBrain in 60 seconds: install the Windows app, add your first local folder, and verify every cited answer.',
    canonicalPath: '/quickstart',
  },
  '/privacy': {
    title: 'Privacy Policy — GhostBrain (Zero-Telemetry Local AI)',
    description:
      'How GhostBrain protects your privacy: zero document uploads, 100% local processing, and Merchant of Record billing privacy through Dodo Payments.',
    canonicalPath: '/privacy',
  },
  '/terms': {
    title: 'Terms of Service & License Agreement — GhostBrain',
    description:
      'Plain-English terms governing GhostBrain desktop software, offline license entitlements, and transactions via Dodo Payments.',
    canonicalPath: '/terms',
  },
  '/refunds': {
    title: 'Refund & Cancellation Policy — GhostBrain',
    description:
      '14-day no-questions-asked refund policy for GhostBrain licenses processed by our Merchant of Record, Dodo Payments.',
    canonicalPath: '/refunds',
  },
  '/claim': {
    title: 'Claim Your License Key — GhostBrain',
    description:
      'Retrieve your offline GhostBrain license key after checkout and activate your Windows desktop workspace without cloud lock-in.',
    canonicalPath: '/claim',
  },
  '/remote': {
    title: 'GhostBrain /remote — Encrypted Mobile Companion',
    description:
      'Pair your phone to your desktop GhostBrain workspace over end-to-end encryption. The relay sees only encrypted ciphertext.',
    canonicalPath: '/remote',
  },
};

/* =========================================================================
 * INTERACTIVE HERO & DESKTOP SHOWCASE SCENARIOS
 * ========================================================================= */
export interface PreviewPrompt {
  id: string;
  chip: string;
  question: string;
  keywords: string[];
  targetSectionId: string;
  sectionLabel: string;
  latencyMs: number;
  answer: string;
  citationLabel: string;
  hoverQuote: string;
}

export interface DocSection {
  id: string;
  label: string;
  heading: string;
  before: string;
  highlight: string;
  after: string;
}

export interface SheetRow {
  row: number;
  id: string;
  category: string;
  owner: string;
  allocation: string;
  note: string;
  highlightCell?: boolean;
}

export interface RevisionSuggestion {
  label: string;
  removed: string;
  added: string;
  revisedText: string;
  summary: string;
}

export interface PreviewDocument {
  id: 'doc-nda' | 'doc-budget' | 'doc-clinic';
  name: string;
  type: 'DOCX' | 'XLSX' | 'PDF';
  folder: string;
  size: string;
  modified: string;
  pageMeta?: string;
  sectionLabel: string;
  sectionHeading: string;
  excerptBefore: string;
  excerptHighlight: string;
  excerptAfter: string;
  draftText: string;
  pillLabel: string;
  prompt: string;
  answerLead: string;
  answerHighlight: string;
  answerTail: string;
  citationLabel: string;
  prompts: PreviewPrompt[];
  sections: DocSection[];
  sheetRows?: SheetRow[];
  revision: RevisionSuggestion;
}

export const PREVIEW_DOCUMENTS: PreviewDocument[] = [
  {
    id: 'doc-nda',
    name: 'Studio_Agreement.docx',
    type: 'DOCX',
    folder: 'Documents / Contracts',
    size: '42 KB',
    modified: 'Today, 10:15 AM',
    sectionLabel: 'Section 8.1',
    sectionHeading: 'Confidentiality',
    excerptBefore:
      'Both parties agree to keep all project documentation, source files, and commercial terms strictly confidential for ',
    excerptHighlight: 'three (3) years from the effective date',
    excerptAfter:
      '. Neither party may disclose protected materials without prior written approval.',
    draftText:
      'Both parties agree to keep all project documentation, source files, and commercial terms strictly confidential for three (3) years from the effective date. Neither party may disclose protected materials without prior written approval.',
    pillLabel: 'Confidentiality term in NDA',
    prompt: 'How long does the confidentiality term in the NDA last?',
    answerLead: 'The confidentiality clause remains active for ',
    answerHighlight: 'three (3) years from the effective date',
    answerTail:
      '. It covers project documentation, source files, and commercial terms unless written approval is granted.',
    citationLabel: '[S1] Studio_Agreement.docx · Section 8.1',
    sections: [
      {
        id: 'sec-7-2',
        label: 'Section 7.2',
        heading: 'Liability & Notice Window',
        before:
          'Either party may raise a written breach claim within fifteen (15) business days of discovery. ',
        highlight: 'Direct liability is capped at fees paid in the prior twelve months',
        after:
          ', excluding willful breach of Section 8 confidentiality obligations.',
      },
      {
        id: 'sec-8-1',
        label: 'Section 8.1',
        heading: 'Confidentiality',
        before:
          'Both parties agree to keep all project documentation, source files, and commercial terms strictly confidential for ',
        highlight: 'three (3) years from the effective date',
        after:
          '. Neither party may disclose protected materials without prior written approval.',
      },
      {
        id: 'sec-8-2',
        label: 'Section 8.2',
        heading: 'Permitted Return & Deletion',
        before:
          'Upon written termination notice, the receiving party shall return or securely erase all copies of protected files within ',
        highlight: 'ten (10) business days and confirm deletion in writing',
        after:
          '. Standard encrypted archive backups rotate out automatically.',
      },
    ],
    prompts: [
      {
        id: 'nda-term',
        chip: 'Confidentiality term?',
        question: 'How long does the confidentiality term last?',
        keywords: ['confidential', 'term', 'year', 'nda', 'long', 'duration', 'expire'],
        targetSectionId: 'sec-8-1',
        sectionLabel: 'Section 8.1',
        latencyMs: 14,
        answer:
          'The confidentiality clause runs for three (3) years from the effective date, protecting project docs, source files, and commercial terms unless written approval is granted.',
        citationLabel: '[S1]',
        hoverQuote:
          'Both parties agree to keep all project documentation… strictly confidential for three (3) years from the effective date.',
      },
      {
        id: 'nda-risks',
        chip: 'Spot risks',
        question: 'Are there any liability or notice risks to flag?',
        keywords: ['risk', 'flag', 'liability', 'notice', 'breach', 'cap', 'issue', 'penalty'],
        targetSectionId: 'sec-7-2',
        sectionLabel: 'Section 7.2',
        latencyMs: 16,
        answer:
          'Two terms stand out: breach claims must be filed within 15 business days, and direct liability is capped at prior 12-month fees (except willful confidentiality breaches).',
        citationLabel: '[S1]',
        hoverQuote:
          'Direct liability is capped at fees paid in the prior twelve months, excluding willful breach of Section 8.',
      },
      {
        id: 'nda-reply',
        chip: 'Draft client reply',
        question: 'Draft a quick reply confirming file deletion terms.',
        keywords: ['draft', 'reply', 'email', 'client', 'delete', 'return', 'write', 'send'],
        targetSectionId: 'sec-8-2',
        sectionLabel: 'Section 8.2',
        latencyMs: 15,
        answer:
          '“Confirmed — per Section 8.2, we will erase all working copies within 10 business days of termination notice and send signed written confirmation for your file.”',
        citationLabel: '[S1]',
        hoverQuote:
          'Return or securely erase all copies of protected files within ten (10) business days and confirm deletion in writing.',
      },
    ],
    revision: {
      label: 'Suggest Revision',
      removed: 'three (3) years',
      added: 'five (5) years',
      revisedText:
        'Both parties agree to keep all project documentation, source files, and commercial terms strictly confidential for five (5) years from the effective date. Neither party may disclose protected materials without prior written approval.',
      summary: 'Extend confidentiality window from 3 to 5 years for long-cycle contracts.',
    },
  },
  {
    id: 'doc-budget',
    name: 'Q4_Budget_Plan.xlsx',
    type: 'XLSX',
    folder: 'Documents / Finance',
    size: '88 KB',
    modified: 'Yesterday, 4:30 PM',
    sectionLabel: 'Operations · Row 12',
    sectionHeading: 'Q4 IT Allocation',
    excerptBefore:
      'Approved Q4 capital line for local workstations, offline storage drives, and internal security tooling: ',
    excerptHighlight: '$45,000 reserved under IT & Infrastructure',
    excerptAfter:
      '. Cloud API recurring spend set to $0 for FY26 Q4.',
    draftText:
      'Approved Q4 capital line for local workstations, offline storage drives, and internal security tooling: $45,000 reserved under IT & Infrastructure. Cloud API recurring spend set to $0 for FY26 Q4.',
    pillLabel: 'Q4 IT budget allocation',
    prompt: 'What is our Q4 IT budget allocation?',
    answerLead: 'Your finance workbook sets aside ',
    answerHighlight: '$45,000 under Operations · Row 12',
    answerTail:
      ' for local workstations, offline storage drives, and security tooling, with recurring cloud API spend set to $0.',
    citationLabel: '[S1] Q4_Budget_Plan.xlsx · Row 12',
    sheetRows: [
      {
        row: 10,
        id: 'row-10',
        category: 'Facilities & Security',
        owner: 'Ops Lead',
        allocation: '$18,500',
        note: 'Badge access & vault safe',
      },
      {
        row: 11,
        id: 'row-11',
        category: 'Compliance Audit Prep',
        owner: 'Legal / CFO',
        allocation: '$12,000',
        note: 'Annual offline review sign-off',
      },
      {
        row: 12,
        id: 'row-12',
        category: 'IT & Local Workstations',
        owner: 'Engineering',
        allocation: '$45,000',
        note: 'Air-gapped PCs & NVMe drives',
        highlightCell: true,
      },
      {
        row: 13,
        id: 'row-13',
        category: 'Staff Training',
        owner: 'HR Team',
        allocation: '$6,400',
        note: 'Local workflow onboarding',
      },
      {
        row: 14,
        id: 'row-14',
        category: 'Recurring Cloud AI APIs',
        owner: 'Finance',
        allocation: '$0',
        note: 'Eliminated via local engine',
      },
    ],
    sections: [
      {
        id: 'row-11',
        label: 'Operations · Row 11',
        heading: 'Compliance Audit Prep',
        before: 'CFO-approved audit preparation line: ',
        highlight: '$12,000 reserved for annual offline compliance sign-off',
        after: ' covering records handling and desktop encryption checks.',
      },
      {
        id: 'row-12',
        label: 'Operations · Row 12',
        heading: 'IT & Local Workstations',
        before: 'Approved Q4 capital line for local workstations and storage: ',
        highlight: '$45,000 reserved under IT & Infrastructure',
        after: ' with zero recurring per-seat token fees.',
      },
      {
        id: 'row-14',
        label: 'Operations · Row 14',
        heading: 'Recurring Cloud AI APIs',
        before: 'External LLM subscription budget: ',
        highlight: '$0 allocated for FY26 Q4 (down from $14,800/yr)',
        after: ' after shifting document review to on-device hardware.',
      },
    ],
    prompts: [
      {
        id: 'budget-it',
        chip: 'IT allocation?',
        question: 'What is our Q4 IT budget allocation?',
        keywords: ['it', 'budget', 'alloc', '45', 'hardware', 'workstation', 'row 12', 'cost'],
        targetSectionId: 'row-12',
        sectionLabel: 'Row 12',
        latencyMs: 12,
        answer:
          'Operations Row 12 allocates $45,000 for local air-gapped workstations, NVMe drives, and internal security tooling — a one-time hardware line with no per-token billing.',
        citationLabel: '[S1]',
        hoverQuote: 'Row 12 — IT & Local Workstations: $45,000 (Air-gapped PCs & NVMe drives).',
      },
      {
        id: 'budget-cloud',
        chip: 'Compare cloud spend',
        question: 'How much are we spending on cloud AI APIs in Q4?',
        keywords: ['cloud', 'api', 'compare', 'spend', 'saving', 'row 14', 'zero', 'llm'],
        targetSectionId: 'row-14',
        sectionLabel: 'Row 14',
        latencyMs: 13,
        answer:
          'Row 14 sets recurring Cloud AI API spend to $0 for FY26 Q4, eliminating external token billing and keeping financial workbooks completely inside your local network.',
        citationLabel: '[S1]',
        hoverQuote: 'Row 14 — Recurring Cloud AI APIs: $0 (Eliminated via local engine).',
      },
      {
        id: 'budget-cfo',
        chip: 'Draft CFO summary',
        question: 'Draft a 1-sentence approval summary for the CFO.',
        keywords: ['cfo', 'summary', 'draft', 'memo', 'approve', 'board', 'email', 'audit'],
        targetSectionId: 'row-11',
        sectionLabel: 'Row 11',
        latencyMs: 14,
        answer:
          '“Q4 reserves $45,000 for local workstations (Row 12) and $12,000 for compliance review (Row 11) while cutting recurring cloud AI API spend to $0.”',
        citationLabel: '[S1]',
        hoverQuote: 'Row 11 — Compliance Audit Prep: $12,000 (Annual offline review sign-off).',
      },
    ],
    revision: {
      label: 'Suggest Revision',
      removed: '$45,000',
      added: '$52,000',
      revisedText:
        'Approved Q4 capital line for local workstations, offline storage drives, and internal security tooling: $52,000 reserved under IT & Infrastructure. Cloud API recurring spend set to $0 for FY26 Q4.',
      summary: 'Add $7,000 buffer for mirrored encrypted backup NVMe drives.',
    },
  },
  {
    id: 'doc-clinic',
    name: 'Clinic_Compliance_Manual.pdf',
    type: 'PDF',
    folder: 'Documents / Compliance',
    size: '1.2 MB',
    modified: 'Mon, 2:05 PM',
    pageMeta: 'PAGE 4 OF 18',
    sectionLabel: 'Section 4.2',
    sectionHeading: 'Air-Gap Protocol',
    excerptBefore:
      'Patient intake records, diagnostic notes, and lab exports must remain on encrypted local storage with ',
    excerptHighlight: 'zero outbound network connections during processing',
    excerptAfter:
      '. External USB transfers require supervisor sign-off and local audit logging.',
    draftText:
      'Patient intake records, diagnostic notes, and lab exports must remain on encrypted local storage with zero outbound network connections during processing. External USB transfers require supervisor sign-off and local audit logging.',
    pillLabel: 'Clinic air-gap rules',
    prompt: 'What are the clinic air-gap rules for patient files?',
    answerLead: 'Intake records, diagnostic notes, and lab exports must stay on local encrypted storage with ',
    answerHighlight: 'zero outbound network connections',
    answerTail:
      ' while being processed. Any removable media export requires supervisor sign-off and a local audit entry.',
    citationLabel: '[S1] Clinic_Compliance_Manual.pdf · Section 4.2',
    sections: [
      {
        id: 'sec-4-1',
        label: 'Section 4.1',
        heading: 'Local Audit Retention',
        before:
          'All access records, file updates, and backup confirmations are retained in tamper-evident local logs for ',
        highlight: 'seven (7) calendar years on encrypted clinic storage',
        after: ' for regulatory inspection.',
      },
      {
        id: 'sec-4-2',
        label: 'Section 4.2',
        heading: 'Air-Gap Protocol',
        before:
          'Patient intake records, diagnostic notes, and lab exports must remain on encrypted local storage with ',
        highlight: 'zero outbound network connections during processing',
        after:
          '. External USB transfers require supervisor sign-off and local audit logging.',
      },
      {
        id: 'sec-4-3',
        label: 'Section 4.3',
        heading: 'USB Export Checklist',
        before:
          'Before transferring any anonymized summary onto removable media, staff must verify encryption, collect ',
        highlight: 'written supervisor sign-off and log the drive serial ID',
        after: ' inside the workstation audit binder.',
      },
    ],
    prompts: [
      {
        id: 'clinic-airgap',
        chip: 'Air-gap rules?',
        question: 'What are the clinic air-gap rules for patient files?',
        keywords: ['air', 'gap', 'rule', 'patient', 'network', 'offline', 'cloud', 'outbound'],
        targetSectionId: 'sec-4-2',
        sectionLabel: 'Section 4.2',
        latencyMs: 13,
        answer:
          'Patient intake records, diagnostic notes, and lab exports must stay on encrypted local storage with zero outbound network connections during processing.',
        citationLabel: '[S1]',
        hoverQuote:
          'Patient intake records… must remain on encrypted local storage with zero outbound network connections during processing.',
      },
      {
        id: 'clinic-usb',
        chip: 'USB export checklist',
        question: 'What is required before exporting files via USB?',
        keywords: ['usb', 'export', 'drive', 'media', 'transfer', 'checklist', 'sign', 'serial'],
        targetSectionId: 'sec-4-3',
        sectionLabel: 'Section 4.3',
        latencyMs: 15,
        answer:
          'Staff must confirm drive encryption, capture written supervisor sign-off, and record the removable drive serial ID inside the local audit log before handoff.',
        citationLabel: '[S1]',
        hoverQuote:
          'Verify encryption, collect written supervisor sign-off and log the drive serial ID inside the workstation audit binder.',
      },
      {
        id: 'clinic-audit',
        chip: 'Audit retention',
        question: 'How long must clinic audit logs be kept?',
        keywords: ['audit', 'log', 'retain', 'retention', 'long', 'year', 'seven', 'inspect'],
        targetSectionId: 'sec-4-1',
        sectionLabel: 'Section 4.1',
        latencyMs: 12,
        answer:
          'Tamper-evident local access logs, document updates, and backup confirmations must be retained for seven (7) calendar years on encrypted clinic storage.',
        citationLabel: '[S1]',
        hoverQuote:
          'Retained in tamper-evident local logs for seven (7) calendar years on encrypted clinic storage.',
      },
    ],
    revision: {
      label: 'Suggest Revision',
      removed: 'supervisor sign-off',
      added: 'dual supervisor and security officer sign-off',
      revisedText:
        'Patient intake records, diagnostic notes, and lab exports must remain on encrypted local storage with zero outbound network connections during processing. External USB transfers require dual supervisor and security officer sign-off and local audit logging.',
      summary: 'Upgrade removable media transfers to dual-approval compliance.',
    },
  },
];

/* =========================================================================
 * HARDWARE ENGINE PROFILES (Plain-English Product Labels)
 * ========================================================================= */
export interface HardwareProfileSpec {
  id: string;
  ramGb: number;
  label: string;
  engineName: string;
  modeTag: string;
  speed: string;
  recommendedFor: string;
  osReserveMb: number;
  engineFootprintMb: number;
  contextWindow: string;
  description: string;
}

export const HARDWARE_PROFILES: HardwareProfileSpec[] = [
  {
    id: 'ram-4',
    ramGb: 4,
    label: '4 GB RAM · Older or Field Laptop',
    engineName: 'Instant Search Mode',
    modeTag: 'SEARCH ONLY',
    speed: '< 20 ms local search',
    recommendedFor: 'Light laptops & sub-notebooks',
    osReserveMb: 2048,
    engineFootprintMb: 400,
    contextWindow: 'Exact passage retrieval',
    description:
      'Reserves a full 2,048 MB for Windows and your open apps. Delivers instant keyword and meaning-based search with exact highlighted citations while keeping older laptops responsive.',
  },
  {
    id: 'ram-8',
    ramGb: 8,
    label: '8 GB RAM · Standard Office Laptop',
    engineName: 'Compact Offline Assistant',
    modeTag: 'CPU MODE',
    speed: 'Responsive CPU replies (~40 tok/s)',
    recommendedFor: 'Everyday office laptops',
    osReserveMb: 2048,
    engineFootprintMb: 1100,
    contextWindow: '4,096 tokens',
    description:
      'Runs the compact local assistant in an isolated background worker so your browser, spreadsheets, and window scrolling stay smooth with generous free memory.',
  },
  {
    id: 'ram-16',
    ramGb: 16,
    label: '16 GB RAM · Pro Workstation (Recommended)',
    engineName: 'Balanced Local Reasoning',
    modeTag: 'RECOMMENDED',
    speed: 'Fast throughput (~65 tok/s)',
    recommendedFor: 'Analysts, founders & developers',
    osReserveMb: 2048,
    engineFootprintMb: 2200,
    contextWindow: '8,192 tokens',
    description:
      'Synthesizes answers across dozens of contracts, manuals, and workbooks with rapid inline citations and smooth multitasking alongside Office and your browser.',
  },
  {
    id: 'ram-32',
    ramGb: 32,
    label: '32 GB+ RAM · Studio & Clinic Rig',
    engineName: 'High-Performance Studio Engine',
    modeTag: 'GPU READY',
    speed: 'Hardware-accelerated (100+ tok/s)',
    recommendedFor: 'Legal vaults, clinics & research teams',
    osReserveMb: 2048,
    engineFootprintMb: 3200,
    contextWindow: '16,384 tokens',
    description:
      'Unlocks DirectML GPU acceleration and wide multi-document context windows for deep cross-file review across extensive local archives.',
  },
];

/* =========================================================================
 * PRICING TIERS (No Jargon, No Merchant Names in Marketing Cards)
 * ========================================================================= */
export interface PricingTier {
  id: 'FREE_STARTER' | 'PERSONAL' | 'CLOUD_PLUS' | 'CLINIC';
  name: string;
  badge: string;
  price: string;
  period: string;
  tagline: string;
  featured?: boolean;
  ctaLabel: string;
  checkoutKey?: keyof typeof CHECKOUT_URLS;
  features: string[];
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'FREE_STARTER',
    name: 'Free Starter',
    badge: 'Forever Free',
    price: '$0',
    period: '/ forever',
    tagline: 'Try GhostBrain on one folder with zero account needed.',
    ctaLabel: 'Download Free (v0.1.2)',
    features: [
      '1 watched folder',
      'Unlimited local search',
      'Cited answers from your files',
      '100% offline · zero telemetry',
    ],
  },
  {
    id: 'PERSONAL',
    name: 'Personal Pro',
    badge: 'Most Popular',
    price: '$49',
    period: '/ year',
    tagline: 'For professionals and founders working across multiple folders.',
    featured: true,
    ctaLabel: 'Get Personal Pro',
    checkoutKey: 'personal',
    features: [
      'Unlimited watched folders & external drives',
      'In-place .docx & .xlsx edits with .bak backups',
      'All hardware performance tiers unlocked',
      'Works 100% offline — instant license key, zero phone-home',
    ],
  },
  {
    id: 'CLOUD_PLUS',
    name: 'Cloud+',
    badge: 'Mobile Companion',
    price: '$4',
    period: '/ month',
    tagline: 'Personal Pro plus encrypted phone access when away from your desk.',
    ctaLabel: 'Subscribe to Cloud+',
    checkoutKey: 'cloudPlus',
    features: [
      'Everything in Personal Pro',
      'Hosted encrypted /remote companion relay',
      'One-scan QR pairing in seconds',
      'Optional cloud assist with local privacy guard',
    ],
  },
  {
    id: 'CLINIC',
    name: 'Clinic Air-Gap',
    badge: 'Air-Gap Enforced',
    price: '$199',
    period: '/ year',
    tagline: 'For law firms, clinics, and labs requiring strict offline isolation.',
    ctaLabel: 'Get Clinic License',
    checkoutKey: 'clinic',
    features: [
      'Hard Air-Gap Lock (outbound network disabled)',
      'Local SQLite index on your Windows drive (Windows login / BitLocker) + Windows DPAPI protection for keys & license',
      'Tamper-evident local activity logs',
      'Works 100% offline — instant license key, zero phone-home',
    ],
  },
];

export const FAQ_ITEMS = [
  {
    question: 'Does GhostBrain ever upload my documents to the cloud?',
    answer:
      'No. In default Offline Mode (Free Starter, Personal Pro, and Clinic Air-Gap), file reading, indexing, search, and answer generation stay 100% on your Windows PC. Zero telemetry is collected and zero document bytes leave your drive.',
  },
  {
    question: 'How does offline license activation work?',
    answer:
      'After checkout, you get an instant license key you can copy or save as a .txt backup. Paste it into Settings → License & Plan inside GhostBrain Desktop — it unlocks immediately with zero internet connection and zero phone-home.',
  },
  {
    question: 'Will GhostBrain slow down my laptop?',
    answer:
      'No. GhostBrain checks your available RAM at launch and keeps a strict 2,048 MB safety floor reserved for Windows and your other apps. Heavy work runs in a background worker so the interface stays crisp.',
  },
  {
    question: 'What is included in Free Starter?',
    answer:
      'Free Starter is $0 forever for 1 watched folder with unlimited local search and cited answers. No credit card, no sign-up, and no hidden query limits.',
  },
  {
    question: 'What is the refund policy?',
    answer:
      'Every paid license comes with a 14-day, no-questions-asked money-back guarantee. See the Refunds page for full cancellation and support details.',
  },
];

/* =========================================================================
 * NON-TECHNICAL USER GUIDE DATA (Shared across /, /download, /quickstart, /security)
 * ========================================================================= */
export interface SupportedFormat {
  id: string;
  title: string;
  extensions: string;
  capability: string;
  editable: boolean;
}

export const SUPPORTED_FORMATS: SupportedFormat[] = [
  {
    id: 'word',
    title: 'Word',
    extensions: '.docx',
    capability: 'Search & Cite · Safe Editing with .bak Backups',
    editable: true,
  },
  {
    id: 'excel',
    title: 'Excel',
    extensions: '.xlsx / .xlsb',
    capability: 'Search & Cite · Safe Editing with .bak Backups',
    editable: true,
  },
  {
    id: 'pdf',
    title: 'PDF',
    extensions: '.pdf',
    capability: 'Search & Cite · Exact Page & Passage Matching',
    editable: false,
  },
  {
    id: 'markdown',
    title: 'Markdown & Notes',
    extensions: '.md, .txt',
    capability: 'Search & Cite · Safe Editing with .bak Backups',
    editable: true,
  },
  {
    id: 'data',
    title: 'Spreadsheets & Data',
    extensions: '.csv, .json',
    capability: 'Search & Cite · Structured Row Matching',
    editable: false,
  },
];

export interface ComparisonRow {
  feature: string;
  free: string;
  personal: string;
  cloudPlus: string;
  clinic: string;
}

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: 'Watched Folders',
    free: '1 folder',
    personal: 'Unlimited & external drives',
    cloudPlus: 'Unlimited & external drives',
    clinic: 'Unlimited & external drives',
  },
  {
    feature: 'Local Hybrid Search & Cited Answers',
    free: 'Unlimited',
    personal: 'Unlimited',
    cloudPlus: 'Unlimited',
    clinic: 'Unlimited',
  },
  {
    feature: 'Local AI Model Tiers (Fast, Balanced, or Deep)',
    free: 'Included',
    personal: 'Included',
    cloudPlus: 'Included',
    clinic: 'Included',
  },
  {
    feature: 'Safe In-Place .docx & .xlsx Editing + .bak Backups',
    free: 'View & cite',
    personal: 'Full edit + .bak',
    cloudPlus: 'Full edit + .bak',
    clinic: 'Full edit + .bak',
  },
  {
    feature: 'Connect My Phone (/remote + Send Note to PC)',
    free: '—',
    personal: '—',
    cloudPlus: 'Included',
    clinic: 'Optional',
  },
  {
    feature: 'Hard Air-Gap Lock & Tamper-Evident Audit Log',
    free: '—',
    personal: '—',
    cloudPlus: '—',
    clinic: 'Enforced',
  },
  {
    feature: 'Offline License Delivery',
    free: 'Free forever',
    personal: 'Instant at /claim · 14-day refund',
    cloudPlus: 'Instant at /claim · 14-day refund',
    clinic: 'Instant at /claim · 14-day refund',
  },
];

export interface WalkthroughStep {
  step: string;
  title: string;
  summary: string;
  detail: string;
}

export const INSTALL_WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    step: '01',
    title: 'Download the Windows installer',
    summary: `${R2_INSTALLER_FILENAME} (${R2_INSTALLER_SIZE_MB}, Windows 10/11 x64)`,
    detail:
      'One direct download from our official release page — no account signup, no credit card, and no background updater nagging you.',
  },
  {
    step: '02',
    title: 'Install to any folder you prefer',
    summary: 'No admin rights required · Pick a folder like D:\\GhostBrain',
    detail:
      'If Windows SmartScreen shows “Windows protected your PC”, click More info → Run anyway. Installing onto a secondary drive? Choose a subfolder such as D:\\GhostBrain rather than bare D:\\.',
  },
  {
    step: '03',
    title: 'Complete the 4-Step Welcome Setup',
    summary: 'Theme → Auto-detected AI Model → Knowledge Folders → 30-Second Tour',
    detail:
      'Pick Light or Dark theme, review the local model automatically sized to protect 2 GB of RAM for Windows, select your first folder, and skim the quick tour.',
  },
  {
    step: '04',
    title: 'Ask & verify every passage',
    summary: 'Every answer opens the exact local paragraph [S1]',
    detail:
      'Ask in plain English, click [S1] beside any sentence to jump straight to the highlighted source inside your document, and save edits safely with automatic .bak backups.',
  },
];

export const TRUST_QUOTE =
  'Your computer stores and processes your knowledge. Your phone is a remote window into your desktop workspace. You control which device can connect.';

export const CONNECTIVITY_MODES = [
  {
    id: 'offline',
    badge: 'Default',
    title: 'Offline Desktop Processing',
    body: 'Everything runs strictly inside your Windows PC. Search, chat, and document reading work in Airplane Mode with 0 bytes leaving your hard drive.',
  },
  {
    id: 'local-index',
    badge: 'Private Disk',
    title: 'Local Workspace & Private Index',
    body: 'Your original files never move from your folders. GhostBrain stores only its private local index under %APPDATA%\\GhostBrain\\data and writes automatic .bak backups before edits.',
  },
  {
    id: 'remote',
    badge: 'Optional',
    title: 'Encrypted Remote Connectivity (/remote)',
    body: 'Pair your phone as a live window into your PC using end-to-end encryption (X25519 + AES-256-GCM) through our blind Remote Connectivity Service. Zero files or plaintext sit on the relay or phone — you control Device Approval and instant revoke.',
  },
] as const;

export const HELP_CENTER_FAQS = [
  {
    question: 'Windows says “Windows protected your PC” (SmartScreen). Is it safe?',
    answer:
      'Yes. Because GhostBrain v0.1.2 is a new independent desktop release, Windows SmartScreen warns until reputation builds up. You can verify the installer’s SHA-256 hash on the Download page first, then click More info → Run anyway.',
  },
  {
    question: 'The Install button is greyed out when I pick D:\\. How do I fix it?',
    answer:
      'Windows installers require a dedicated subfolder rather than a bare drive root. Type or select a folder name like D:\\GhostBrain (or E:\\Apps\\GhostBrain) and the Install button turns active immediately.',
  },
  {
    question: 'My phone will not connect when I scan the QR code or enter the code.',
    answer:
      'Check that both your PC and phone are online, make sure GhostBrain Desktop is open, and generate a fresh invitation code inside Connect My Phone. If prompted on your desktop, click Approve on Device Approval to finish pairing.',
  },
  {
    question: 'Will GhostBrain slow down my laptop or freeze my browser?',
    answer:
      'No. GhostBrain checks available memory before launching and enforces a strict 2 GB OS RAM safety floor for Windows and your everyday apps, automatically choosing Search Only, Mid, High, or Max to match your hardware.',
  },
  {
    question: 'How do .bak backups protect my Word and Excel files?',
    answer:
      'Before GhostBrain saves any in-place edit to a .docx, .xlsx, or .md file, it creates an automatic sibling .bak backup before every save beside your original file so you can always inspect or revert the previous version.',
  },
  {
    question: 'Where do I get my license key after buying?',
    answer:
      'Your offline license key is available right away on the /claim page using the payment reference from your checkout receipt. Copy it or download the .txt backup, then paste it into Settings → License & Plan inside GhostBrain Desktop.',
  },
  {
    question: 'How do I reset GhostBrain without deleting my original documents?',
    answer:
      'Your original files stay safely in your own Documents folders. Removing the private local index folder at %APPDATA%\\GhostBrain\\data resets GhostBrain cleanly without touching a single original Word, Excel, or PDF file.',
  },
  {
    question: 'Need direct support or a 14-day refund?',
    answer:
      'Every paid license includes a 14-day, no-questions-asked refund window. Visit the Refunds page for cancellation and receipt instructions, or reply directly to your order confirmation email for personal support.',
  },
] as const;

/* =========================================================================
 * REAL ELECTRON DESKTOP APP SHOWCASE VIEWS (2-Category Desktop Sidebar)
 * Screenshots captured live into apps/web/public/screenshots/
 * ========================================================================= */
export interface DesktopShowcaseView {
  id: 'assistant' | 'knowledge' | 'activities' | 'models' | 'devices' | 'privacy';
  category: 'Workspace' | 'System';
  label: string;
  src: string;
  alt: string;
  title: string;
  caption: string;
  callouts: { label: string; detail: string }[];
}

export const DESKTOP_SHOWCASE_VIEWS: DesktopShowcaseView[] = [
  {
    id: 'assistant',
    category: 'Workspace',
    label: 'Assistant',
    src: '/screenshots/desktop-assistant.png',
    alt: 'GhostBrain Desktop Assistant view showing a local question, grounded answer, and inline [S1] citation',
    title: 'Grounded answers with instant source verification',
    caption:
      'Ask in plain English across every watched folder on your PC. Responses cite the exact passage locally inside the 2-category Workspace / System shell.',
    callouts: [
      { label: '[S1] local citations', detail: 'Every factual claim links straight to the exact paragraph or spreadsheet row on disk.' },
      { label: '2-category sidebar', detail: 'Clean Workspace (Assistant, Knowledge, Activities) and System (Models, Devices, Privacy) navigation.' },
      { label: 'Zero cloud prompts', detail: 'All search and synthesis run strictly inside your Windows PC.' },
    ],
  },
  {
    id: 'knowledge',
    category: 'Workspace',
    label: 'Knowledge & Documents',
    src: '/screenshots/desktop-knowledge.png',
    alt: 'GhostBrain Desktop Knowledge and Documents view with watched folders and local preview',
    title: 'Your folders, indexed privately with safe .bak editing',
    caption:
      'Add only the directories you choose, browse indexed Word, Excel, PDF, Markdown, and CSV files, and edit safely without moving originals.',
    callouts: [
      { label: '.bak backup protection', detail: 'An automatic sibling .bak backup is written beside originals before every save.' },
      { label: 'Folder sandbox', detail: 'GhostBrain never scans outside the folders you explicitly add.' },
      { label: 'Private local index', detail: 'Index data lives strictly in %APPDATA%\\GhostBrain\\data.' },
    ],
  },
  {
    id: 'activities',
    category: 'Workspace',
    label: 'Activities',
    src: '/screenshots/desktop-activities.png',
    alt: 'GhostBrain Desktop Activities view showing local indexing status and recent actions',
    title: 'Clear local activity history & indexing status',
    caption:
      'See exactly what GhostBrain indexed, modified, or backed up on your machine — zero hidden background uploads or mystery cloud syncing.',
    callouts: [
      { label: 'Live index progress', detail: 'Track scanned files and local updates in real time.' },
      { label: 'Backup audit trail', detail: 'Every saved edit and .bak safety copy is logged locally.' },
      { label: '0 bytes uploaded', detail: 'No telemetry calls leave your workstation.' },
    ],
  },
  {
    id: 'models',
    category: 'System',
    label: 'AI Models',
    src: '/screenshots/desktop-models.png',
    alt: 'GhostBrain Desktop AI Models view showing hardware auto-tiering and 2 GB OS RAM safety reserve',
    title: 'Hardware auto-tiering that respects your laptop',
    caption:
      'Pick Search Only, Mid, High, or Max tiers — GhostBrain auto-detects system RAM and locks a 2,048 MB OS safety floor so Windows stays smooth.',
    callouts: [
      { label: 'Hardware auto-tiering', detail: 'Automatically matches model size to your PC’s real CPU, GPU, and RAM.' },
      { label: '2 GB OS safety floor', detail: 'Prevents freezes alongside Excel, Chrome, and video calls.' },
      { label: 'Offline local runtime', detail: 'Runs downloaded models directly on your machine with no per-token bills.' },
    ],
  },
  {
    id: 'devices',
    category: 'System',
    label: 'Paired Devices',
    src: '/screenshots/desktop-devices.png',
    alt: 'GhostBrain Desktop Paired Devices view with QR pairing code and device approval controls',
    title: 'Desktop-controlled encrypted phone pairing',
    caption:
      'Scan a temporary QR invitation to open a live remote window into your PC — approve every phone explicitly and revoke access in one click.',
    callouts: [
      { label: 'QR pairing & approval', detail: 'Short-lived invitation codes plus explicit desktop Device Approval.' },
      { label: 'End-to-end encrypted', detail: 'Messages travel locked via X25519 + AES-256-GCM; the relay sees only ciphertext.' },
      { label: 'One-click revoke', detail: 'Sever any connected phone immediately from your desktop.' },
    ],
  },
  {
    id: 'privacy',
    category: 'System',
    label: 'Privacy',
    src: '/screenshots/desktop-privacy.png',
    alt: 'GhostBrain Desktop Privacy view showing zero-cloud boundary, air-gap toggle, and offline license activation',
    title: 'Verifiable zero-cloud privacy & offline licensing',
    caption:
      'Control your air-gap lock, review local storage boundaries, and activate offline licenses with zero phone-home or always-online accounts.',
    callouts: [
      { label: 'Zero-cloud privacy', detail: 'Works in Airplane Mode with outbound connections strictly blocked when locked.' },
      { label: 'Offline license activation', detail: 'Paste your key locally from /claim — no recurring login check.' },
      { label: 'You own your data', detail: 'Reset the index without ever touching your original files.' },
    ],
  },
];
