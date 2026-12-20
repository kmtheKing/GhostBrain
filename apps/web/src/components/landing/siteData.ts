export type SiteRoute =
  | '/'
  | '/hardware'
  | '/pricing'
  | '/security'
  | '/download'
  | '/quickstart'
  | '/privacy'
  | '/terms'
  | '/refunds'
  | '/claim'
  | '/remote';

export const R2_INSTALLER_URL = 'https://updates.ghostbrain.app/GhostBrain%20Setup%200.1.2.exe';
export const R2_INSTALLER_FILENAME = 'GhostBrain Setup 0.1.2.exe';
export const R2_INSTALLER_VERSION = '0.1.2';
export const R2_INSTALLER_SIZE_MB = '248.1 MB';
export const R2_INSTALLER_BYTES = '260,195,604 bytes';
export const R2_INSTALLER_SHA256 =
  '9f83a74b21d5b3f201e74f8b0561a3d90234b68e923832c3f191bfa35160864e';
export const R2_INSTALLER_SHA512 =
  '+AddzdeXhQw1gXA/KXXgAF6iKUvuOT5zikx+JEhxkurnKjjUEo/CTrnBHOI1FDgl0kekUaW4D57J1zqW9A+f3Q==';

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

export const DODO_CHECKOUT_URLS = {
  personal: '/pricing?checkout=personal',
  cloudPlus: '/pricing?checkout=cloud_plus',
  clinic: '/pricing?checkout=clinic',
} as const;

export const DODO_SIGNER_URL =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_DODO_SIGNER_URL?.trim() ||
  'https://ghostbrain-dodo-signer.kamalmoayed.workers.dev';

export const ROUTE_META: Record<
  SiteRoute,
  { title: string; description: string; canonicalPath: string }
> = {
  '/': {
    title: 'GhostBrain — Private Offline AI Workspace & Local Document Assistant',
    description:
      'The privacy-first AI that lives on your machine. Search, chat with, and edit local .docx and .xlsx files 100% offline with cited answers and hardware auto-tuning.',
    canonicalPath: '/',
  },
  '/hardware': {
    title: 'Hardware & RAM Calculator — GhostBrain Offline Desktop AI',
    description:
      'See how GhostBrain auto-tunes its local AI engine to your system RAM (4 GB to 32 GB+) with a guaranteed 2,048 MB OS safety reserve.',
    canonicalPath: '/hardware',
  },
  '/pricing': {
    title: 'Pricing & Offline Licensing — GhostBrain Local AI Workspace',
    description:
      'Start free with 1 watched folder or unlock unlimited folders with Personal Pro ($49/yr) or Clinic Air-Gap ($199/yr). Instant offline license keys via Dodo Payments.',
    canonicalPath: '/pricing',
  },
  '/security': {
    title: 'Security Architecture & Cryptographic Proof — GhostBrain',
    description:
      'Inspect GhostBrain’s air-gap boundary, local content hashing, AES-256 database encryption, and zero-knowledge end-to-end mobile pairing.',
    canonicalPath: '/security',
  },
  '/download': {
    title: 'Download GhostBrain Setup 0.0.1 — Offline Desktop Installer',
    description:
      'Download GhostBrain Setup 0.0.1.exe, verify the SHA-512 cryptographic checksum, check system requirements, and activate your offline license key.',
    canonicalPath: '/download',
  },
  '/quickstart': {
    title: 'Quickstart Guide & Offline Setup — GhostBrain Desktop',
    description:
      'Get started with GhostBrain in 60 seconds: install the desktop engine, index your first local folder, and experience instant cited answers.',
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
      'Retrieve your offline GhostBrain license key after checkout and activate your desktop workspace without cloud lock-in.',
    canonicalPath: '/claim',
  },
  '/remote': {
    title: 'GhostBrain /remote — Zero-Knowledge E2EE Mobile Companion',
    description:
      'Pair your phone to your desktop GhostBrain workspace over end-to-end encryption. The relay sees only ciphertext.',
    canonicalPath: '/remote',
  },
};

/* =========================================================================
 * SIMPLIFIED PROTOTYPE DATA (1-2 Simple Files for Clear UX)
 * ========================================================================= */
export interface PrototypeDocument {
  id: string;
  name: string;
  type: 'DOCX' | 'XLSX';
  folder: string;
  size: string;
  modified: string;
  citedClause: string;
  highlightSummary: string;
}

export const PROTOTYPE_DOCUMENTS: PrototypeDocument[] = [
  {
    id: 'doc-1',
    name: 'Client_Agreement.docx',
    type: 'DOCX',
    folder: 'My Documents / Contracts',
    size: '42 KB',
    modified: 'Today, 10:15 AM',
    citedClause:
      'Section 8.1 (Confidentiality): Both parties agree that all project documentation, proprietary source data, and operational files shall remain strictly confidential for a period of three (3) years from the effective date.',
    highlightSummary: 'Confidentiality term is 3 years from effective date.',
  },
  {
    id: 'doc-2',
    name: 'Q4_Budget_Plan.xlsx',
    type: 'XLSX',
    folder: 'My Documents / Finance',
    size: '88 KB',
    modified: 'Yesterday, 4:30 PM',
    citedClause:
      'Worksheet: Operations · Row 12 (IT & Infrastructure): Allocation of $45,000 for local air-gapped workstations and offline compliance tooling approved for Q4.',
    highlightSummary: 'IT reserve allocation is $45,000 for local air-gapped workstations.',
  },
];

export interface PrototypeQuery {
  id: string;
  prompt: string;
  targetDocId: string;
  answerText: string;
  citationBadge: string;
  sourceDocName: string;
}

export const PROTOTYPE_QUERIES: PrototypeQuery[] = [
  {
    id: 'q1',
    prompt: 'What is the confidentiality term in our agreement?',
    targetDocId: 'doc-1',
    answerText:
      'According to your local contract, project documentation and confidential materials remain protected for three (3) years from the agreement date.',
    citationBadge: '[Source 1: Client_Agreement.docx · Section 8.1]',
    sourceDocName: 'Client_Agreement.docx',
  },
  {
    id: 'q2',
    prompt: 'What is our Q4 IT budget allocation?',
    targetDocId: 'doc-2',
    answerText:
      'Your financial plan reserves $45,000 under Operations Row 12 for local air-gapped hardware and offline compliance infrastructure.',
    citationBadge: '[Source 2: Q4_Budget_Plan.xlsx · Row 12]',
    sourceDocName: 'Q4_Budget_Plan.xlsx',
  },
];

/* =========================================================================
 * SIMPLIFIED HARDWARE ENGINE PROFILES (Product-First Labels — No Raw Names)
 * ========================================================================= */
export interface HardwareProfileSpec {
  id: string;
  ramGb: number;
  label: string;
  engineName: string;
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
    label: '4 GB RAM · Legacy or Field Laptop',
    engineName: 'Instant Search & Retrieval Engine',
    speed: '< 20 ms Hybrid Search',
    recommendedFor: 'Light laptops & sub-notebooks',
    osReserveMb: 2048,
    engineFootprintMb: 400,
    contextWindow: '2,048 Tokens',
    description:
      'Guarantees a 2,048 MB OS RAM safety reserve. Delivers instantaneous keyword + semantic local search with exact highlighted citations, keeping your machine smooth and fast.',
  },
  {
    id: 'ram-8',
    ramGb: 8,
    label: '8 GB RAM · Standard Office Laptop',
    engineName: 'Compact Offline Assistant Engine',
    speed: 'Fast CPU Inference (~40 tok/s)',
    recommendedFor: 'Everyday office laptops & MacBook Air',
    osReserveMb: 2048,
    engineFootprintMb: 1100,
    contextWindow: '4,096 Tokens',
    description:
      'Runs the compact local assistant engine in an isolated background thread. Leaves ample free memory for your browser and apps while providing natural language answers.',
  },
  {
    id: 'ram-16',
    ramGb: 16,
    label: '16 GB RAM · Pro Workstation (Recommended)',
    engineName: 'Balanced Local Reasoning Engine',
    speed: 'High-Throughput (~65 tok/s)',
    recommendedFor: 'Professional developers & analysts',
    osReserveMb: 2048,
    engineFootprintMb: 2200,
    contextWindow: '8,192 Tokens',
    description:
      'Enables deep multi-document synthesis across dozens of contracts and spreadsheets with high speed, instant paragraph citations, and rich formatting.',
  },
  {
    id: 'ram-32',
    ramGb: 32,
    label: '32 GB+ RAM · Studio & Enterprise Rig',
    engineName: 'High-Performance Studio Engine',
    speed: 'Hardware-Accelerated (100+ tok/s)',
    recommendedFor: 'Power users, legal vaults, clinics',
    osReserveMb: 2048,
    engineFootprintMb: 3200,
    contextWindow: '16,384 Tokens',
    description:
      'Unlocks full GPU hardware acceleration and large document context windows for instantaneous answers across extensive multi-folder document archives.',
  },
];

/* =========================================================================
 * PRICING TIERS
 * ========================================================================= */
export interface PricingTier {
  id: 'FREE_STARTER' | 'PERSONAL' | 'CLOUD_PLUS' | 'CLINIC';
  name: string;
  badge: string;
  price: string;
  period: string;
  billingNote: string;
  description: string;
  featured?: boolean;
  ctaLabel: string;
  ctaHref: string;
  isDownload?: boolean;
  features: string[];
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'PERSONAL',
    name: 'Personal Pro',
    badge: 'Most Popular',
    price: '$49',
    period: '/ year',
    billingNote: 'Instant offline key via Dodo Payments',
    description:
      'For professionals and founders who need to index and query multiple working folders on their PC.',
    featured: true,
    ctaLabel: 'Get Personal Pro — $49/yr',
    ctaHref: DODO_CHECKOUT_URLS.personal,
    features: [
      'Unlimited watched folders and external drives',
      'All local engine performance tiers',
      'In-place .docx and .xlsx editing with .bak backups',
      'Expanded document memory & cross-file reasoning',
      'Offline cryptographic license (zero phone-home)',
    ],
  },
  {
    id: 'CLOUD_PLUS',
    name: 'Cloud+',
    badge: 'Mobile Companion',
    price: '$4',
    period: '/ month',
    billingNote: 'Cancel anytime via Dodo Payments portal',
    description:
      'Personal Pro plus hosted end-to-end encrypted mobile companion pairing and cloud co-processing.',
    ctaLabel: 'Subscribe to Cloud+ — $4/mo',
    ctaHref: DODO_CHECKOUT_URLS.cloudPlus,
    features: [
      'Everything in Personal Pro (unlimited folders)',
      'Hosted /remote mobile companion relay',
      'End-to-end encrypted QR pairing in seconds',
      'Optional cloud co-processor for large workloads',
      'Local privacy guard before optional cloud prompts',
    ],
  },
  {
    id: 'CLINIC',
    name: 'Clinic / Enterprise',
    badge: 'Air-Gap Enforced',
    price: '$199',
    period: '/ year',
    billingNote: 'Per workstation · Volume discounts available',
    description:
      'For law firms, healthcare clinics, and researchers requiring verified air-gapped compliance.',
    ctaLabel: 'Get Clinic License — $199/yr',
    ctaHref: DODO_CHECKOUT_URLS.clinic,
    features: [
      'Hard Air-Gap Lock (external sockets physically disabled)',
      'AES-256 encrypted local database storage',
      'Tamper-evident local audit logs',
      'Zero-telemetry architecture for strict compliance audits',
      'Perpetual offline activation via USB or clipboard',
    ],
  },
];

export const FAQ_ITEMS = [
  {
    question: 'Does GhostBrain ever upload my documents to the cloud?',
    answer:
      'No. In default Offline Mode (Free Starter, Personal Pro, and Clinic), all file processing, indexing, and question answering happen 100% locally on your computer. Zero telemetry is collected and zero document bytes leave your hard drive.',
  },
  {
    question: 'How does offline license activation work without internet?',
    answer:
      'When you purchase a license through our Merchant of Record (Dodo Payments), you receive a compact cryptographic token. The GhostBrain desktop app verifies this token mathematically using an embedded public key in less than a millisecond with zero network connection.',
  },
  {
    question: 'Will GhostBrain slow down my computer or freeze my screen?',
    answer:
      'No. GhostBrain checks your available system memory before running and reserves a guaranteed 2,048 MB (2 GB) of RAM strictly for your operating system and other apps. Inference runs in an isolated background process so your interface stays smooth.',
  },
  {
    question: 'Can I test it before purchasing a license?',
    answer:
      'Yes. The Free Starter tier is included with the download and is 100% free forever for 1 watched folder. You only upgrade if you want unlimited folders or air-gapped clinic features.',
  },
  {
    question: 'What is the refund policy?',
    answer:
      'We offer a 14-day, no-questions-asked money-back guarantee for all paid licenses processed through Dodo Payments. You can cancel or request a refund anytime within 14 days.',
  },
];
