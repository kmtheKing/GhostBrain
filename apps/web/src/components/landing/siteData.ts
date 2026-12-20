export type SiteRoute =
  | '/'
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
export const R2_INSTALLER_SIZE_MB = '500.2 MB';
export const R2_INSTALLER_BYTES = '524,524,956 bytes';
export const R2_INSTALLER_SHA256 =
  'dc46d27beed7c8ed6fb5ebaeaf07e3a55ce5cd449c0e339621062aa03e72e863';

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
  personal: safeExternalUrl(viteEnv.VITE_DODO_CHECKOUT_PERSONAL),
  cloudPlus: safeExternalUrl(viteEnv.VITE_DODO_CHECKOUT_CLOUD_PLUS),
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
      'Download GhostBrain-Setup-0.1.2.exe (500.2 MB), verify the SHA-256 checksum, check Windows requirements, and start free with 1 watched folder and unlimited local search.',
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
export interface PreviewDocument {
  id: 'doc-nda' | 'doc-budget' | 'doc-clinic';
  name: string;
  type: 'DOCX' | 'XLSX' | 'PDF';
  folder: string;
  size: string;
  modified: string;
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
  },
  {
    id: 'doc-clinic',
    name: 'Clinic_Compliance_Manual.pdf',
    type: 'PDF',
    folder: 'Documents / Compliance',
    size: '1.2 MB',
    modified: 'Mon, 2:05 PM',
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
      'AES-256 encrypted local knowledge database',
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
