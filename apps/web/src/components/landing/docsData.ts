export type DocCategory =
  | 'Getting Started'
  | 'Workspace'
  | 'System & Models'
  | 'Phone Remote Access'
  | 'Plans, Licensing & Privacy';

export interface DocCallout {
  kind: 'tip' | 'privacy';
  title: string;
  body: string;
}

export interface DocArticle {
  id: string;
  category: DocCategory;
  title: string;
  summary: string;
  readTime: string;
  keywords: string[];
  intro: string;
  steps: { heading: string; detail: string }[];
  callout?: DocCallout;
  codeBlock?: { label: string; command: string };
}

export const DOC_CATEGORIES: DocCategory[] = [
  'Getting Started',
  'Workspace',
  'System & Models',
  'Phone Remote Access',
  'Plans, Licensing & Privacy',
];

export const DOC_ARTICLES: DocArticle[] = [
  // 1. Getting Started (3 articles)
  {
    id: 'install-windows',
    category: 'Getting Started',
    title: 'Install on Windows (SmartScreen & folder tip)',
    summary: 'Download the official installer, verify SHA-256, and choose any folder.',
    readTime: '2 min',
    keywords: ['install', 'windows', 'smartscreen', 'd:', 'folder', 'exe', 'sha256', 'download'],
    intro:
      'GhostBrain runs natively on Windows 10 and Windows 11 (64-bit). No administrator rights, account sign-up, or cloud runtime is required.',
    steps: [
      {
        heading: 'Download the official installer',
        detail:
          'Grab GhostBrain-Setup-0.1.2.exe (141.0 MB) directly from the Download page or GitHub Releases.',
      },
      {
        heading: 'Verify file integrity (optional)',
        detail:
          'Run the PowerShell checksum command below and match it against the published SHA-256 hash on the Download or Security page.',
      },
      {
        heading: 'Pass Windows SmartScreen calmly',
        detail:
          'Because v0.1.2 is a new independent release, Windows may display “Windows protected your PC.” Click More info → Run anyway after verifying the hash.',
      },
      {
        heading: 'Choose a subfolder on secondary drives',
        detail:
          'Installing on D:\\? Windows disables the Next button on a bare drive root. Enter a subfolder such as D:\\GhostBrain instead.',
      },
    ],
    codeBlock: {
      label: 'Verify SHA-256 in Windows PowerShell',
      command: 'Get-FileHash "GhostBrain-Setup-0.1.2.exe" -Algorithm SHA256',
    },
    callout: {
      kind: 'tip',
      title: 'No account needed',
      body: 'Free Starter activates right away on launch for 1 watched folder and unlimited local search.',
    },
  },
  {
    id: 'welcome-setup',
    category: 'Getting Started',
    title: '4-Step Welcome Setup & First Folder',
    summary: 'Set your theme, hardware tier, first knowledge folder, and take a 30-second tour.',
    readTime: '2 min',
    keywords: ['setup', 'welcome', 'first run', 'folder', 'theme', 'onboarding'],
    intro:
      'On your first launch, a calm 4-step welcome flow sizes GhostBrain to your PC and connects your first local folder.',
    steps: [
      {
        heading: 'Choose Light or Dark theme',
        detail: 'Pick whichever workspace surface feels easiest on your eyes. You can switch anytime in Settings.',
      },
      {
        heading: 'Review your auto-detected AI tier',
        detail:
          'GhostBrain checks your RAM and selects Search Only, Mid, High, or Max while keeping 2,048 MB reserved for Windows.',
      },
      {
        heading: 'Add your first Knowledge folder',
        detail:
          'Choose a folder you already know — like Contracts, Taxes, or Notes. GhostBrain only reads folders you explicitly add.',
      },
      {
        heading: 'Complete the 30-second tour',
        detail:
          'Try asking a question about the seeded Quickstart guide or your own files, then click any [S1] badge to verify the exact passage.',
      },
    ],
    callout: {
      kind: 'privacy',
      title: 'Files never move',
      body: 'Your original documents stay inside their existing folders. GhostBrain stores only a local index in %APPDATA%\\GhostBrain\\data.',
    },
  },
  {
    id: 'search-only-vs-models',
    category: 'Getting Started',
    title: 'Search Only vs. Local AI Models',
    summary: 'Decide when instant local search is enough vs. downloading a Qwen3.5 model.',
    readTime: '2 min',
    keywords: ['search only', 'model', 'qwen', 'offline', 'download', 'ram', 'speed'],
    intro:
      'You never have to download a large AI model just to find answers in your files. GhostBrain separates fast search from optional local synthesis.',
    steps: [
      {
        heading: 'Start immediately in Search Only',
        detail:
          'Works out of the box with zero model downloads on 4 GB+ laptops. Hybrid keyword + vector search returns cited passages in under 20 ms.',
      },
      {
        heading: 'Download an optional local Qwen3.5 model when ready',
        detail:
          'Open System → AI Models and click Download on a model matched to your PC (2B, 4B, or 9B). Weights download directly from Hugging Face over HTTPS.',
      },
      {
        heading: 'Switch or delete models anytime',
        detail:
          'Pause, resume, or remove downloaded .gguf weights whenever you want to free disk space. Your search index and documents remain intact.',
      },
    ],
    callout: {
      kind: 'tip',
      title: 'Zero per-token billing',
      body: 'Once a local model finishes downloading, it runs offline on your CPU or GPU with zero usage limits or API costs.',
    },
  },

  // 2. Workspace (4 articles)
  {
    id: 'assistant-citations',
    category: 'Workspace',
    title: 'Using Assistant & Clickable [S1] Citations',
    summary: 'Ask plain-English questions and open the exact passage behind every answer.',
    readTime: '2 min',
    keywords: ['assistant', 'chat', 'citation', 's1', 'verify', 'source', 'hallucination'],
    intro:
      'Every answer inside Workspace → Assistant links directly to the passages pulled from your watched folders so you never have to trust a guess.',
    steps: [
      {
        heading: 'Ask naturally in plain English',
        detail:
          'Try questions like “How long does the confidentiality clause last?” or “What did Q4 reserve for IT?” GhostBrain searches locally first.',
      },
      {
        heading: 'Click [S1], [S2], etc. beside any claim',
        detail:
          'Clicking a citation badge opens the exact file section, spreadsheet row, or page in the right pane and highlights the matched text.',
      },
      {
        heading: 'Double-check critical numbers and clauses',
        detail:
          'Local AI models can still misread dense tables or legal phrasing. Always inspect the highlighted source before signing or sending.',
      },
    ],
    callout: {
      kind: 'privacy',
      title: '100% on-device chat',
      body: 'Prompts, answers, citations, and chat history stay strictly inside your PC. Nothing is sent to train external models.',
    },
  },
  {
    id: 'knowledge-documents',
    category: 'Workspace',
    title: 'Knowledge & Documents (.docx, .xlsx, .pdf)',
    summary: 'Add folders, filter indexed files, and understand supported file types.',
    readTime: '2 min',
    keywords: ['knowledge', 'documents', 'docx', 'xlsx', 'xlsb', 'pdf', 'csv', 'md', 'folders'],
    intro:
      'GhostBrain keeps a clean allowlist of watched folders inside Workspace → Knowledge & Documents. It never scans outside those boundaries.',
    steps: [
      {
        heading: 'Add or remove watched folders',
        detail:
          'Free Starter includes 1 watched folder; paid plans unlock unlimited folders and external drives. Removing a folder removes only its index rows.',
      },
      {
        heading: 'Supported office & note formats',
        detail:
          'Index Word (.docx), Excel (.xlsx, .xls, .xlsb), PDF (.pdf), Markdown & text (.md, .txt), and structured data (.csv, .json).',
      },
      {
        heading: 'Incremental change detection',
        detail:
          'GhostBrain hashes files locally with BLAKE3-256 to skip unchanged files and pick up renames or edits automatically.',
      },
    ],
    callout: {
      kind: 'privacy',
      title: 'Symlinks & traversal blocked',
      body: 'Path authorization rejects links escaping your approved folders so GhostBrain stays strictly inside your chosen workspace.',
    },
  },
  {
    id: 'activities-log',
    category: 'Workspace',
    title: 'Tracking Everything in Activities',
    summary: 'Audit indexing events, searches, edits, model changes, and phone approvals.',
    readTime: '1 min',
    keywords: ['activities', 'log', 'history', 'audit', 'activity-log'],
    intro:
      'Workspace → Activities gives you a clear, readable timeline of what GhostBrain did on your PC — no black-box background tasks.',
    steps: [
      {
        heading: 'Review local workspace events',
        detail:
          'See indexed files, saved edits, `.bak` backup writes, searches, model switches, and device pairing/revocation events in chronological order.',
      },
      {
        heading: 'Stored locally with bounded size',
        detail:
          'Events are saved in %APPDATA%\\GhostBrain\\activity-log.jsonl and automatically capped at roughly 500 entries so logs never bloat your drive.',
      },
    ],
    callout: {
      kind: 'privacy',
      title: 'Zero telemetry',
      body: 'Your activity log stays strictly on your hard drive and is never transmitted to GhostBrain servers.',
    },
  },
  {
    id: 'safe-editing-bak',
    category: 'Workspace',
    title: 'Safe In-Place Editing & .bak Backups',
    summary: 'Edit Word, Excel, Markdown, and text files with automatic sibling backups.',
    readTime: '2 min',
    keywords: ['edit', 'bak', 'backup', 'atomic', 'restore', 'docx', 'xlsx', 'save'],
    intro:
      'GhostBrain lets you update documents directly inside the workspace without risking partial writes or lost drafts.',
    steps: [
      {
        heading: 'Open a file and edit in place',
        detail:
          'Select any editable file (.md, .txt, .docx, .xlsx, .xls, .xlsb, or supported text/PDF edits) inside Knowledge & Documents.',
      },
      {
        heading: 'Automatic sibling .bak backup before every save',
        detail:
          'Before replacing your file, GhostBrain writes changes via an atomic temporary file and saves an automatic sibling <filename>.bak backup beside the original.',
      },
      {
        heading: 'Revert anytime from the .bak file',
        detail:
          'If you want your previous version back, rename or copy <filename>.bak right in File Explorer to restore the prior state cleanly.',
      },
    ],
    callout: {
      kind: 'tip',
      title: 'One sibling backup per file',
      body: 'Each save refreshes <filename>.bak with the version immediately prior to your latest edit. Keep separate archival backups for multi-version history.',
    },
  },

  // 3. System & Models (2 articles)
  {
    id: 'choosing-ai-models',
    category: 'System & Models',
    title: 'Choosing Mid, High, or Max AI Models',
    summary: 'Pick the right Qwen3.5 local model size for your CPU, GPU, and RAM.',
    readTime: '2 min',
    keywords: ['mid', 'high', 'max', 'qwen3.5', 'gpu', 'cpu', 'directml', 'model tier'],
    intro:
      'GhostBrain matches local Qwen3.5 models to your machine so answers stay snappy without overwhelming your laptop.',
    steps: [
      {
        heading: '4 GB RAM → Search Only',
        detail: 'Best for older or field laptops. Instant hybrid search and cited excerpts with zero AI memory pressure.',
      },
      {
        heading: '8 GB RAM → Mid (Qwen3.5-2B)',
        detail: 'Compact local answers running smoothly in an isolated background worker beside your browser.',
      },
      {
        heading: '16 GB RAM → High (Qwen3.5-4B)',
        detail: 'Recommended balance of speed, multi-document synthesis, and everyday office multitasking.',
      },
      {
        heading: '32 GB+ RAM / GPU → Max (Qwen3.5-9B)',
        detail: 'Largest context and richest synthesis, accelerated on supported Windows DirectML GPUs.',
      },
    ],
    callout: {
      kind: 'tip',
      title: 'Verify download integrity',
      body: 'GhostBrain checks the GGUF header (v2/v3) and exact catalog byte length before activating any downloaded model.',
    },
  },
  {
    id: 'ram-reserve-explained',
    category: 'System & Models',
    title: 'How the 2 GB OS RAM Reserve Works',
    summary: 'Why GhostBrain never starves Windows, Excel, or Chrome for memory.',
    readTime: '1 min',
    keywords: ['ram', 'memory', '2gb', '2048', 'slow', 'freeze', 'watchdog'],
    intro:
      'Local AI apps feel sluggish when they consume every last megabyte of RAM. GhostBrain enforces a hard safety reserve instead.',
    steps: [
      {
        heading: 'Checks free RAM before loading',
        detail:
          'GhostBrain always locks a 2,048 MB (2 GB) operating-system safety floor for Windows and your open apps before starting local inference.',
      },
      {
        heading: 'Runs inside an isolated worker process',
        detail:
          'Document parsing, embeddings, and AI generation execute off the UI thread so window scrolling and typing stay responsive.',
      },
      {
        heading: 'Emergency unload watchdog',
        detail:
          'If memory gets tight while multitasking, GhostBrain safely unloads the active model and stays usable in instant Search Only mode.',
      },
    ],
  },

  // 4. Phone Remote Access (2 articles)
  {
    id: 'connect-my-phone',
    category: 'Phone Remote Access',
    title: 'Connect My Phone (QR Code & 8-Char Code)',
    summary: 'Pair your phone to your PC workspace securely in under 30 seconds.',
    readTime: '2 min',
    keywords: ['phone', 'mobile', 'qr', 'pair', 'code', 'remote', 'connect'],
    intro:
      'Your phone never stores a copy of your documents. It acts as an end-to-end encrypted remote window into your running Windows desktop.',
    steps: [
      {
        heading: 'Open System → Paired Devices on your PC',
        detail:
          'Make sure both your PC and phone are online, then click Connect My Phone to create a temporary invitation.',
      },
      {
        heading: 'Scan the QR code or enter GB-XXXX-XXXX',
        detail:
          'Codes expire after 5 minutes on your desktop (max 10-minute SHA-256 hash TTL on the relay). QR links pass the code in the URL fragment, never in HTTP headers.',
      },
      {
        heading: 'Confirm Device Approval on your PC',
        detail:
          'Three wrong guesses lock out the invitation automatically. Once approved, messages travel end-to-end encrypted (X25519 + Ed25519 + AES-256-GCM).',
      },
    ],
    callout: {
      kind: 'privacy',
      title: 'Blind relay — and ePHI note',
      body: 'The relay sees only ciphertext and routing metadata (never your files or chats). Do not send patient-identifiable ePHI through /remote unless a signed BAA is in place.',
    },
  },
  {
    id: 'device-approval-quick-notes',
    category: 'Phone Remote Access',
    title: 'Device Approval, Quick Notes & Revoking Access',
    summary: 'Send notes straight to your PC folder and kill access instantly if a phone is lost.',
    readTime: '2 min',
    keywords: ['approve', 'quick note', 'send note', 'revoke', 'disconnect', 'lost phone'],
    intro:
      'You always remain in control of which phones can reach your desktop workspace.',
    steps: [
      {
        heading: 'Approve every new device explicitly',
        detail:
          'Nothing pairs silently. GhostBrain holds new connections until you approve the device fingerprint on your desktop screen.',
      },
      {
        heading: 'Send Quick Notes to your PC',
        detail:
          'Inside /remote Chat, capture a quick thought and tap Send Note to PC. Offline notes queue locally in your browser and clear after desktop acknowledgment.',
      },
      {
        heading: 'Revoke access in one click',
        detail:
          'Lost a phone or done traveling? Open System → Paired Devices and click Revoke access. Active keys are wiped immediately and future handshakes are blocked.',
      },
    ],
  },

  // 5. Plans, Licensing & Privacy (3 articles)
  {
    id: 'plans-comparison',
    category: 'Plans, Licensing & Privacy',
    title: 'Free Starter vs. Personal Pro vs. Cloud+ vs. Clinic',
    summary: 'Understand exact limits, features, and why Free Starter has no query cap.',
    readTime: '2 min',
    keywords: ['pricing', 'plan', 'free', 'personal pro', 'cloud+', 'clinic', 'refund'],
    intro:
      'Every GhostBrain plan runs the full local search and offline workspace directly on your PC. Upgrade only when you need more folders, phone access, or clinic controls.',
    steps: [
      {
        heading: 'Free Starter ($0 forever)',
        detail: '1 watched folder, unlimited local search, cited answers, and zero account required.',
      },
      {
        heading: 'Personal Pro ($49 / year)',
        detail: 'Unlimited watched folders and external drives, full in-place editing with sibling .bak backups, and all hardware tiers.',
      },
      {
        heading: 'Cloud+ ($4 / month)',
        detail: 'Personal Pro plus hosted encrypted /remote phone companion and Send Note to PC.',
      },
      {
        heading: 'Clinic Air-Gap ($199 / year)',
        detail: 'Designed for sensitive offices requiring strict offline isolation, local activity audit trails, and instant offline key activation.',
      },
    ],
    callout: {
      kind: 'tip',
      title: '14-day money-back guarantee',
      body: 'Every paid license includes a 14-day, no-questions-asked refund window via your order receipt.',
    },
  },
  {
    id: 'activate-license-claim',
    category: 'Plans, Licensing & Privacy',
    title: 'Activating Your Offline Key & /claim Recovery',
    summary: 'Retrieve your key after purchase and unlock GhostBrain without phone-home checks.',
    readTime: '2 min',
    keywords: ['license', 'claim', 'activate', 'offline', 'key', 'payment_id', 'receipt'],
    intro:
      'Paid licenses verify mathematically right on your PC — no recurring login, no always-online license server, and zero tracking of which files you open.',
    steps: [
      {
        heading: 'Retrieve your key on /claim',
        detail:
          'After checkout, paste the payment reference (payment_id) from your receipt on the /claim page. Newly minted keys remain claimable for 7 days.',
      },
      {
        heading: 'Save a .txt backup copy',
        detail:
          'Click Copy License Key or Download .txt Backup so you can store your key safely offline or transfer it via USB.',
      },
      {
        heading: 'Paste inside Settings → License & Plan',
        detail:
          'Open GhostBrain Desktop, paste the key, and click Activate. Your key is saved inside Windows DPAPI-protected storage.',
      },
    ],
  },
  {
    id: 'troubleshooting-reset',
    category: 'Plans, Licensing & Privacy',
    title: 'Troubleshooting & Resetting Local Data',
    summary: 'Reset the index cleanly without touching a single original Word, Excel, or PDF file.',
    readTime: '2 min',
    keywords: ['reset', 'uninstall', 'appdata', 'troubleshoot', 'bitlocker', 'sqlite', 'delete'],
    intro:
      'Because GhostBrain keeps its workspace index completely separate from your original documents, resetting or removing it is safe and instant.',
    steps: [
      {
        heading: '1-Click Reset inside Desktop',
        detail:
          'Go to System → Settings → Advanced → Reset App Data… → Confirm Clean Reset. This clears chats, index rows, paired devices, and activity logs while keeping original files and downloaded models.',
      },
      {
        heading: 'Remove every trace after uninstalling',
        detail:
          'The uninstaller keeps %APPDATA%\\GhostBrain by default so you never lose models by accident. Run the PowerShell command below to erase everything manually.',
      },
      {
        heading: 'Enable Windows BitLocker for disk encryption',
        detail:
          'While keys and licenses use Windows DPAPI, brain.sqlite in v0.1.2 relies on your Windows login and full-disk encryption. Enable BitLocker on laptops holding confidential files.',
      },
    ],
    codeBlock: {
      label: 'Full manual removal of local app data (Windows PowerShell)',
      command: 'Remove-Item -LiteralPath "$env:APPDATA\\GhostBrain" -Recurse -Force',
    },
    callout: {
      kind: 'privacy',
      title: 'Original documents untouched',
      body: 'Resetting or deleting %APPDATA%\\GhostBrain never deletes files stored in your Documents or watched folders.',
    },
  },
];
