import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  Cpu,
  Download,
  FileText,
  FolderLock,
  HardDrive,
  Laptop,
  Lock,
  Scale,
  Search,
  Shield,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SIZE_MB,
  R2_INSTALLER_URL,
  R2_INSTALLER_VERSION,
  SUPPORTED_FORMATS,
  SiteRoute,
} from './siteData';
import { DOC_ARTICLES, DOC_CATEGORIES } from './docsData';
import { BreadcrumbNav } from './SecondaryPages';

interface NavigateProps {
  onNavigate: (route: SiteRoute | string) => void;
}

/* =========================================================================
 * 1. /why-ghostbrain — Cloud AI vs. Windows Search vs. GhostBrain
 * ========================================================================= */
const COMPARISON_MATRIX = [
  {
    criterion: 'Files stay on your PC',
    cloud: 'No — uploaded to external servers',
    windows: 'Yes — local only',
    ghost: 'Yes — 100% local folders',
  },
  {
    criterion: 'Understands meaning, not just exact words',
    cloud: 'Yes',
    windows: 'No — literal keyword match only',
    ghost: 'Yes — hybrid keyword + meaning',
  },
  {
    criterion: 'Opens exact [S1] passage to verify',
    cloud: 'Often guesses or summarizes loosely',
    windows: 'Lists filenames only',
    ghost: 'Yes — jumps straight to highlighted text',
  },
  {
    criterion: 'Safe .docx / .xlsx edits with .bak backups',
    cloud: 'Copy-paste out of browser',
    windows: 'Not supported',
    ghost: 'Yes — automatic sibling .bak before save',
  },
  {
    criterion: 'Works in Airplane Mode / offline',
    cloud: 'No — fails without internet',
    windows: 'Yes',
    ghost: 'Yes — search & local Qwen3.5 offline',
  },
  {
    criterion: 'Pricing',
    cloud: '$20–$30 / month per seat',
    windows: 'Built into Windows',
    ghost: '$0 Free · $49/yr Personal Pro',
  },
] as const;

export const WhyGhostBrainPage: React.FC<NavigateProps> = ({ onNavigate }) => {
  return (
    <div className="sp-page">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="wrap">
        <div className="pg-hero">
          <span className="section-kicker">Why GhostBrain</span>
          <h1 className="sp-h1">
            Cloud AI reads your secrets.
            <br />
            Windows Search misses the answer.
          </h1>
          <p className="sp-lead">
            You shouldn&apos;t have to choose between keeping confidential files private and finding the exact paragraph you need in seconds.
          </p>
          <div className="sp-cta-row">
            <a
              href={R2_INSTALLER_URL}
              download={R2_INSTALLER_FILENAME}
              className="btn primary"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Free for Windows</span>
            </a>
            <a
              href="/how-it-works"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/how-it-works');
              }}
              className="btn"
            >
              <span>See how it works</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
          <p className="pg-hero-meta">
            Free forever on 1 folder · No account required · v{R2_INSTALLER_VERSION} ({R2_INSTALLER_SIZE_MB})
          </p>
        </div>
      </div>

      {/* Warm Paper Contrast Band: 3-Way Comparison Matrix */}
      <section className="ed-band-paper pg-paper-band">
        <div className="ed-paper-grain" aria-hidden="true" />
        <div className="wrap ed-band-inner">
          <div className="pg-band-head">
            <span className="ed-index">Side-by-Side Comparison</span>
            <h2>Built for files that should never be uploaded.</h2>
          </div>

          <div className="cmp-wrap" role="region" aria-label="Cloud AI vs Windows Search vs GhostBrain" tabIndex={0}>
            <table className="cmp-table pg-matrix">
              <thead>
                <tr>
                  <th scope="col">What Matters</th>
                  <th scope="col">Cloud AI Chatbots</th>
                  <th scope="col">Windows Search</th>
                  <th scope="col" className="is-col-featured">GhostBrain</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_MATRIX.map((row) => (
                  <tr key={row.criterion}>
                    <th scope="row">{row.criterion}</th>
                    <td>{row.cloud}</td>
                    <td>{row.windows}</td>
                    <td className="is-col-featured">{row.ghost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3 Concise "Before vs. After" Reality Cards */}
      <div className="wrap">
        <section className="sp-section pg-no-top-border">
          <span className="section-kicker">Before vs. After</span>
          <h2 className="sp-h2">Three quiet upgrades to your workday.</h2>
          <div className="sp-grid-3 mt-6">
            <article className="sp-card is-accent">
              <span className="sp-badge is-pop">01</span>
              <h3>No More Upload Anxiety</h3>
              <p>
                <strong>Before:</strong> Hesitating before pasting a client contract, tax sheet, or memo into a browser chat.<br />
                <strong>After:</strong> Ask freely on your own PC — zero documents ever leave your hard drive.
              </p>
            </article>

            <article className="sp-card">
              <span className="sp-badge">02</span>
              <h3>No More &ldquo;Where Was That Clause?&rdquo;</h3>
              <p>
                <strong>Before:</strong> Opening twelve PDFs and scrolling with Ctrl+F hoping you guess the exact wording.<br />
                <strong>After:</strong> Instant hybrid recall in under 20 ms that jumps straight to the cited <code>[S1]</code> passage.
              </p>
            </article>

            <article className="sp-card">
              <span className="sp-badge">03</span>
              <h3>Less Than 2 Months of a Cloud Chatbot</h3>
              <p>
                <strong>Before:</strong> Paying $20–$30 every single month for a subscription that locks your files in someone else&apos;s cloud.<br />
                <strong>After:</strong> Start free on 1 folder forever, or unlock unlimited folders for $49/year.
              </p>
            </article>
          </div>

          <div className="sp-cta-row">
            <a
              href="/use-cases"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/use-cases');
              }}
              className="btn"
            >
              <span>Explore real use cases</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
            <a
              href="/docs"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/docs');
              }}
              className="btn"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Read the docs</span>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
};

/* =========================================================================
 * 2. /use-cases — Who It's Built For (4 Personas — Honest, No HIPAA Claims)
 * ========================================================================= */
const PERSONAS = [
  {
    id: 'legal',
    label: 'Legal',
    Icon: Scale,
    role: 'Solo attorneys, paralegals & contract teams',
    pain: 'Privileged agreements and discovery PDFs cannot be pasted into public cloud AI tools.',
    question: '“Which vendor agreements cap direct liability or expire in the next 90 days?”',
    outcome: 'Searches local case folders in under 20 ms and opens the exact numbered clause [S1] for manual review before you advise a client.',
    plan: 'Personal Pro ($49/yr) or Clinic Air-Gap ($199/yr)',
    note: 'Supports internal confidentiality workflows; GhostBrain does not hold SOC 2 or legal audit certifications.',
  },
  {
    id: 'medical',
    label: 'Medical & Clinics',
    Icon: Stethoscope,
    role: 'Private practices, researchers & clinic admins',
    pain: 'Intake procedures, SOP manuals, and sensitive notes need strict offline handling without cloud subscriptions.',
    question: '“What is our clinic checklist for removable USB transfers and audit retention?”',
    outcome: 'Answers directly from local SOP PDFs in Airplane Mode with zero document uploads. Pair with Windows BitLocker full-disk encryption.',
    plan: 'Clinic Air-Gap ($199/yr)',
    note: 'Honest note: GhostBrain is not HIPAA-certified or a medical device; do not send ePHI over /remote without a signed BAA.',
  },
  {
    id: 'freelancers',
    label: 'Freelancers',
    Icon: Laptop,
    role: 'Consultants, designers, writers & founders',
    pain: 'Client SOWs, invoices, and project briefs scatter across folders when you juggle ten deadlines.',
    question: '“Did this client approve two revision rounds or three in the signed brief?”',
    outcome: 'Cites the exact line from local .docx and .pdf briefs, and updates drafts safely with automatic sibling .bak backups.',
    plan: 'Free Starter ($0) or Personal Pro ($49/yr)',
    note: 'Optional Cloud+ ($4/mo) adds encrypted phone lookup when meeting clients away from your desk.',
  },
  {
    id: 'finance',
    label: 'Finance & Ops',
    Icon: Briefcase,
    role: 'Accountants, bookkeepers & operations leads',
    pain: 'Budgets, vendor spreadsheets, and payroll exports are too sensitive for external LLM APIs.',
    question: '“What did Operations Row 12 reserve for IT hardware vs. recurring cloud spend?”',
    outcome: 'Matches exact rows across local .xlsx, .xlsb, and .csv workbooks without uploading a single cell or paying per-token fees.',
    plan: 'Personal Pro ($49/yr) or Cloud+ ($4/mo)',
    note: 'Keeps 2,048 MB of RAM free so Excel and accounting tools stay snappy.',
  },
] as const;

export const UseCasesPage: React.FC<NavigateProps> = ({ onNavigate }) => {
  const [selectedPersona, setSelectedPersona] = useState<string>('all');

  const visiblePersonas =
    selectedPersona === 'all'
      ? PERSONAS
      : PERSONAS.filter((p) => p.id === selectedPersona);

  return (
    <div className="sp-page">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="wrap">
        <div className="pg-hero">
          <span className="section-kicker">Who It&apos;s Built For</span>
          <h1 className="sp-h1">Private answers for real office work.</h1>
          <p className="sp-lead">
            Pick your role to see the exact questions professionals answer locally on Windows — without sending client, clinic, or finance files to the cloud.
          </p>

          <div className="pg-pill-bar" role="group" aria-label="Filter by role">
            <button
              type="button"
              aria-pressed={selectedPersona === 'all'}
              className={`pg-pill ${selectedPersona === 'all' ? 'is-active' : ''}`}
              onClick={() => setSelectedPersona('all')}
            >
              All Roles
            </button>
            {PERSONAS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={selectedPersona === p.id}
                className={`pg-pill ${selectedPersona === p.id ? 'is-active' : ''}`}
                onClick={() => setSelectedPersona(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className={`pg-persona-grid ${visiblePersonas.length === 1 ? 'is-single' : ''}`}>
          {visiblePersonas.map(({ id, label, Icon, role, pain, question, outcome, plan, note }) => (
            <article key={id} className="pg-persona-card">
              <div className="pg-persona-top">
                <span className="pg-persona-ico">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <span className="sp-badge">{label}</span>
                  <h2>{role}</h2>
                </div>
              </div>

              <dl className="pg-persona-dl">
                <div>
                  <dt>Everyday Pain</dt>
                  <dd>{pain}</dd>
                </div>
                <div>
                  <dt>Real Question</dt>
                  <dd className="pg-quote-inline">{question}</dd>
                </div>
                <div>
                  <dt>GhostBrain Outcome</dt>
                  <dd>{outcome}</dd>
                </div>
                <div>
                  <dt>Recommended Plan</dt>
                  <dd>
                    <strong>{plan}</strong>
                    <span className="pg-persona-note">{note}</span>
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>

        {/* Supported File Formats Strip */}
        <section className="sp-section">
          <span className="section-kicker">Supported Formats</span>
          <h2 className="sp-h2">Works with the files already on your drive.</h2>
          <div className="fmt-grid is-dark mt-6">
            {SUPPORTED_FORMATS.map((fmt) => (
              <div key={fmt.id} className="fmt-item is-dark">
                <div className="fmt-item-top">
                  <FileText className="w-4 h-4 fmt-ico" aria-hidden="true" />
                  <strong>{fmt.title}</strong>
                  <span className="fmt-ext">{fmt.extensions}</span>
                </div>
                <p>{fmt.capability}</p>
              </div>
            ))}
          </div>

          <div className="sp-cta-row">
            <a
              href={R2_INSTALLER_URL}
              download={R2_INSTALLER_FILENAME}
              className="btn primary"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Free for Windows</span>
            </a>
            <a
              href="/#pricing"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/#pricing');
              }}
              className="btn"
            >
              <span>Compare Plans</span>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
};

/* =========================================================================
 * 3. /how-it-works — 4-Step Pipeline + Network Boundary + Under the Hood
 * ========================================================================= */
const PIPELINE_STEPS = [
  {
    num: '01',
    Icon: FolderLock,
    title: 'You Pick the Folder',
    body: 'GhostBrain only indexes directories you explicitly add under Knowledge & Documents. Links or paths escaping those folders are blocked.',
  },
  {
    num: '02',
    Icon: HardDrive,
    title: 'Local Index Built on Your Drive',
    body: 'A local SQLite index (brain.sqlite) with BLAKE3 content hashes is stored in %APPDATA%\\GhostBrain on your Windows drive — 0 KB uploaded.',
  },
  {
    num: '03',
    Icon: Cpu,
    title: 'Instant Hybrid Recall (<20 ms) + Local AI',
    body: 'Combines keyword and semantic search directly on your PC, then optionally runs local Qwen3.5 models on CPU/GPU while keeping a 2 GB OS RAM reserve.',
  },
  {
    num: '04',
    Icon: ShieldCheck,
    title: 'Verified [S1] Citations & Safe .bak Edits',
    body: 'Click any citation badge to jump to the exact passage. Saving edits writes atomically and leaves an automatic sibling .bak backup beside the original.',
  },
] as const;

export const HowItWorksPage: React.FC<NavigateProps> = ({ onNavigate }) => {
  return (
    <div className="sp-page">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="wrap">
        <div className="pg-hero">
          <span className="section-kicker">How GhostBrain Works</span>
          <h1 className="sp-h1">Your PC is the brain. The cloud gets nothing.</h1>
          <p className="sp-lead">
            Four plain-English steps turn messy local folders into a fast, cited, private workspace running completely on your own hardware.
          </p>
        </div>

        {/* 4-Step Visual Pipeline */}
        <div className="pg-pipeline" aria-label="4-step local processing pipeline">
          {PIPELINE_STEPS.map(({ num, Icon, title, body }) => (
            <article key={num} className="pg-pipe-step">
              <div className="pg-pipe-top">
                <span className="pg-pipe-num">{num}</span>
                <Icon className="w-5 h-5 sp-ico" aria-hidden="true" />
              </div>
              <h2>{title}</h2>
              <p>{body}</p>
            </article>
          ))}
        </div>

        {/* 2-Column Boundary Card: What Stays on PC vs Optional Network */}
        <section className="sp-section">
          <span className="section-kicker">Honest Network Boundary</span>
          <h2 className="sp-h2">What stays on your PC vs. optional network.</h2>
          <div className="pg-boundary-grid">
            <article className="pg-boundary-card is-local">
              <div className="pg-boundary-head">
                <Lock className="w-5 h-5 sp-ico" aria-hidden="true" />
                <h3>Always Stays on Your PC</h3>
              </div>
              <ul>
                <li><Check className="w-4 h-4" aria-hidden="true" /><span>Your original .docx, .xlsx, .pdf, .md, .txt, and .csv files</span></li>
                <li><Check className="w-4 h-4" aria-hidden="true" /><span>Local SQLite search index (<code>brain.sqlite</code>) &amp; embeddings</span></li>
                <li><Check className="w-4 h-4" aria-hidden="true" /><span>Chat history, search queries, prompts, and citations</span></li>
                <li><Check className="w-4 h-4" aria-hidden="true" /><span>Automatic sibling <code>.bak</code> backups, activity log &amp; app log</span></li>
                <li><Check className="w-4 h-4" aria-hidden="true" /><span>Downloaded <code>Qwen3.5</code> models &amp; DPAPI-protected license key</span></li>
              </ul>
            </article>

            <article className="pg-boundary-card">
              <div className="pg-boundary-head">
                <Shield className="w-5 h-5 sp-ico" aria-hidden="true" />
                <h3>Optional / Transparent Network</h3>
              </div>
              <ul>
                <li><ArrowRight className="w-4 h-4" aria-hidden="true" /><span><strong>Hugging Face model download:</strong> Only when you click Download in AI Models (zero documents sent).</span></li>
                <li><ArrowRight className="w-4 h-4" aria-hidden="true" /><span><strong>Optional <code>/remote</code> phone window:</strong> Standby keepalive ping only until you pair &amp; approve a phone; thereafter end-to-end encrypted ciphertext only.</span></li>
                <li><ArrowRight className="w-4 h-4" aria-hidden="true" /><span><strong>Update check:</strong> Passive version check at launch (<code>autoDownload = false</code>). Fails silently offline.</span></li>
                <li><ArrowRight className="w-4 h-4" aria-hidden="true" /><span><strong>Offline license activation:</strong> Retrieve once at <code>/claim</code> after purchase; activates locally with zero phone-home.</span></li>
              </ul>
            </article>
          </div>
        </section>

        {/* Collapsible "Under the Hood" for IT & Security Reviewers */}
        <section className="sp-section">
          <details className="pg-tech-accordion">
            <summary>
              <div>
                <span className="section-kicker">For IT &amp; Security Reviewers</span>
                <h2>Under the hood: architecture &amp; primitives</h2>
              </div>
              <ChevronDown className="w-5 h-5 pg-chev" aria-hidden="true" />
            </summary>
            <div className="pg-tech-body">
              <div className="pg-tech-grid">
                <div>
                  <h3>Desktop Containment</h3>
                  <p>
                    Electron renderer runs with <code>sandbox: true</code>, <code>contextIsolation: true</code>, <code>nodeIntegration: false</code>, strict CSP, and all browser permissions denied by default. Indexing and inference run in an isolated forked worker (<code>rag-worker.js</code>).
                  </p>
                </div>
                <div>
                  <h3>Filesystem Integrity</h3>
                  <p>
                    <code>path-authorizer.ts</code> blocks <code>..</code> traversal, alternate data streams, UNC escapes, symlinks/junctions leaving watched roots, and hardlinks. <code>safe-write.js</code> writes via atomic <code>.tmp</code> + <code>fsync</code> + rename with automatic sibling <code>.bak</code> backup.
                  </p>
                </div>
                <div>
                  <h3>Local Storage &amp; Keys</h3>
                  <p>
                    Local SQLite index (<code>brain.sqlite</code>) uses FTS5 + 256-dim vector embeddings + streaming BLAKE3-256 content hashes, protected by your Windows login / BitLocker (no SQLCipher key pragma in v0.1.2 yet). Relay private keys and license tokens use Windows DPAPI (<code>safeStorage</code>).
                  </p>
                </div>
                <div>
                  <h3>Remote E2EE &amp; Offline Licensing</h3>
                  <p>
                    <code>/remote</code> uses ephemeral X25519 ECDH, Ed25519 mutual signatures, HKDF-SHA256 directional keys, AES-256-GCM (nonce-after-tag), PBKDF2-HMAC-SHA256 (600,000 iterations), SHA-256 pairing directory hashes (≤10 min TTL), and 3-strike lockout. Offline licenses verify locally via Ed25519.
                  </p>
                </div>
              </div>
              <div className="sp-cta-row">
                <a
                  href="/security"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/security');
                  }}
                  className="btn primary"
                >
                  <span>Read Full Security Policy</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/privacy');
                  }}
                  className="btn"
                >
                  <span>Read Full Privacy Policy</span>
                </a>
              </div>
            </div>
          </details>
        </section>
      </div>
    </div>
  );
};

/* =========================================================================
 * 4. /docs — Linear-Style 2-Column Documentation & Guides Hub
 * ========================================================================= */
export const DocsHubPage: React.FC<NavigateProps> = ({ onNavigate }) => {
  const [activeId, setActiveId] = useState<string>(DOC_ARTICLES[0].id);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return DOC_ARTICLES;
    return DOC_ARTICLES.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.keywords.some((k) => k.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  const activeIndex = DOC_ARTICLES.findIndex((a) => a.id === activeId);
  const activeArticle =
    activeIndex >= 0 ? DOC_ARTICLES[activeIndex] : DOC_ARTICLES[0];
  const prevArticle = activeIndex > 0 ? DOC_ARTICLES[activeIndex - 1] : null;
  const nextArticle =
    activeIndex >= 0 && activeIndex < DOC_ARTICLES.length - 1
      ? DOC_ARTICLES[activeIndex + 1]
      : null;

  const selectArticle = (id: string) => {
    setActiveId(id);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="sp-page docs-page">
      <BreadcrumbNav onNavigate={onNavigate} />
      <div className="wrap docs-layout">
        {/* Mobile Collapsible Topic Selector */}
        <button
          type="button"
          className="docs-mobile-toggle"
          aria-expanded={mobileNavOpen}
          onClick={() => setMobileNavOpen((v) => !v)}
        >
          <span>
            <BookOpen className="w-4 h-4 inline mr-2" aria-hidden="true" />
            {activeArticle.category} / {activeArticle.title}
          </span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 ${mobileNavOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {/* Sticky Left Sidebar (240px) */}
        <aside
          className={`docs-sidebar ${mobileNavOpen ? 'is-open' : ''}`}
          aria-label="Documentation topics"
        >
          <div className="docs-search-wrap">
            <Search className="w-4 h-4 docs-search-ico" aria-hidden="true" />
            <label htmlFor="docs-search-input" className="sr-only">
              Search documentation guides
            </label>
            <input
              id="docs-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search guides…"
              autoComplete="off"
            />
            {searchQuery && (
              <button
                type="button"
                className="docs-clear-btn"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <nav className="docs-nav">
            {DOC_CATEGORIES.map((category) => {
              const items = filteredArticles.filter((a) => a.category === category);
              if (items.length === 0) return null;
              return (
                <div key={category} className="docs-group">
                  <div className="docs-group-label">{category}</div>
                  {items.map((article) => (
                    <button
                      key={article.id}
                      type="button"
                      aria-current={activeArticle.id === article.id ? 'page' : undefined}
                      className={`docs-nav-item ${
                        activeArticle.id === article.id ? 'is-active' : ''
                      }`}
                      onClick={() => selectArticle(article.id)}
                    >
                      {article.title}
                    </button>
                  ))}
                </div>
              );
            })}

            {filteredArticles.length === 0 && (
              <p className="docs-empty">
                No guides match &ldquo;{searchQuery}&rdquo;.{' '}
                <button type="button" onClick={() => setSearchQuery('')}>
                  Clear filter
                </button>
              </p>
            )}
          </nav>
        </aside>

        {/* Single Crisp Reading Canvas (max-width: 720px) */}
        <article className="docs-article">
          <div className="docs-article-meta">
            <span>{activeArticle.category}</span>
            <span aria-hidden="true">·</span>
            <span>{activeArticle.readTime} read</span>
          </div>

          <h1>{activeArticle.title}</h1>
          <p className="docs-intro">{activeArticle.intro}</p>

          <ol className="docs-steps">
            {activeArticle.steps.map((step, idx) => (
              <li key={step.heading}>
                <span className="docs-step-idx">{String(idx + 1).padStart(2, '0')}</span>
                <div>
                  <h2>{step.heading}</h2>
                  <p>{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>

          {activeArticle.codeBlock && (
            <div className="docs-code-box">
              <div className="docs-code-label">{activeArticle.codeBlock.label}</div>
              <code>{activeArticle.codeBlock.command}</code>
            </div>
          )}

          {activeArticle.callout && (
            <div
              className={`docs-callout ${
                activeArticle.callout.kind === 'privacy' ? 'is-privacy' : ''
              }`}
            >
              <strong>
                {activeArticle.callout.kind === 'privacy' ? (
                  <Lock className="w-4 h-4 inline mr-1.5" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4 inline mr-1.5" aria-hidden="true" />
                )}
                {activeArticle.callout.title}
              </strong>
              <p>{activeArticle.callout.body}</p>
            </div>
          )}

          {/* Prev / Next Navigation */}
          <div className="docs-pager">
            {prevArticle ? (
              <button
                type="button"
                className="docs-pager-btn"
                onClick={() => selectArticle(prevArticle.id)}
              >
                <span className="docs-pager-dir">
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  Previous
                </span>
                <strong>{prevArticle.title}</strong>
              </button>
            ) : (
              <span />
            )}

            {nextArticle && (
              <button
                type="button"
                className="docs-pager-btn is-next"
                onClick={() => selectArticle(nextArticle.id)}
              >
                <span className="docs-pager-dir">
                  Next
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <strong>{nextArticle.title}</strong>
              </button>
            )}
          </div>
        </article>
      </div>
    </div>
  );
};
