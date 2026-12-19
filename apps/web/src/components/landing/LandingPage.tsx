import React, { useEffect, useState, FormEvent } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Download,
  Edit3,
  Eye,
  FileText,
  Folder,
  Layers,
  Lock,
  MessageSquare,
  Monitor,
  Phone,
  Save,
  Search,
  Shield,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PLATFORM_DOWNLOADS,
  R2_INSTALLER_FILENAME,
  R2_INSTALLER_SHA256,
  R2_INSTALLER_SIZE_MB,
  R2_INSTALLER_URL,
  R2_INSTALLER_VERSION,
  ROUTE_META,
  SiteRoute,
} from './siteData';

export interface LayoutProps {
  currentRoute: SiteRoute;
  onNavigate: (route: SiteRoute) => void;
  onEnterRemote: () => void;
  children: React.ReactNode;
}

export const SiteFooter: React.FC<{
  onNavigate: (route: SiteRoute) => void;
  onEnterRemote: () => void;
}> = ({ onNavigate }) => {
  return (
    <footer className="footer public-footer">
      <div className="wrap">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="block"
        >
          <img
            src="/assets/ghostbrain-horizontal-lockup.png"
            alt="GhostBrain"
            className="lockup"
          />
        </a>

        <nav aria-label="Site information">
          <a
            href="/hardware"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/hardware');
            }}
          >
            Hardware
          </a>
          <a
            href="/security"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/security');
            }}
          >
            Security
          </a>
          <a
            href="/quickstart"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/quickstart');
            }}
          >
            Quickstart
          </a>
          <a
            href="/privacy"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/privacy');
            }}
          >
            Privacy
          </a>
          <a
            href="/terms"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/terms');
            }}
          >
            Terms
          </a>
          <a
            href="/refunds"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/refunds');
            }}
          >
            Refunds
          </a>
        </nav>
      </div>
    </footer>
  );
};

export const SiteLayout: React.FC<LayoutProps> = ({
  currentRoute,
  onNavigate,
  onEnterRemote,
  children,
}) => {
  useEffect(() => {
    const meta = ROUTE_META[currentRoute] ?? ROUTE_META['/'];
    document.title = meta.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) {
      descEl.setAttribute('content', meta.description);
    }
  }, [currentRoute]);

  const isHome = currentRoute === '/';

  return (
    <div className="dark public-v4 min-h-screen flex flex-col bg-[#111412] text-[#F5F3EE]">
      {!isHome && (
        <header className="wrap landscape-nav py-3.5 border-b border-[#353E36] bg-[#111412]">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="site-brand"
            aria-label="GhostBrain Home"
          >
            <img
              src="/assets/logo.png"
              alt=""
              width={28}
              height={28}
              className="glyph inline-block w-7 h-7 object-contain"
            />
            <b>GhostBrain</b>
          </a>

          <nav aria-label="Public site" className="flex items-center gap-7 text-sm font-medium">
            <a
              href="/#showcase"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
                setTimeout(() => {
                  document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
            >
              Desktop
            </a>
            <a
              href="/#pricing"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
                setTimeout(() => {
                  document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
            >
              Pricing
            </a>
            <a
              href="/remote"
              onClick={(e) => {
                e.preventDefault();
                onEnterRemote();
              }}
            >
              Remote
            </a>
          </nav>

          <a
            href="/download"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/download');
            }}
            className="btn primary public-cta font-bold"
          >
            Get GhostBrain
          </a>
        </header>
      )}
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter onNavigate={onNavigate} onEnterRemote={onEnterRemote} />
    </div>
  );
};

export const HomePageContent: React.FC<{
  onNavigate: (route: SiteRoute) => void;
}> = ({ onNavigate }) => {
  // Hero Prompt state
  const [promptInput, setPromptInput] = useState('');
  const [promptResult, setPromptResult] = useState<boolean>(false);
  const [copiedSha, setCopiedSha] = useState<boolean>(false);

  // Desktop Showcase state
  const [deskNav, setDeskNav] = useState<'assistant' | 'knowledge' | 'activity' | 'devices' | 'settings'>('assistant');
  const [selectedFile, setSelectedFile] = useState<number>(0);
  const [editMode, setEditMode] = useState<boolean>(false);
  const [savedDraft, setSavedDraft] = useState<boolean>(false);
  const [draftContent, setDraftContent] = useState<string>(
    'Both parties agree to keep project documentation and proprietary materials confidential for three years from the effective date. Neither party shall disclose proprietary information without prior written approval.'
  );
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  const sampleQuestion = 'How long does the confidentiality clause last?';

  const handleUseSampleQuestion = () => {
    setPromptInput(sampleQuestion);
    setPromptResult(true);
  };

  const handlePromptSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (promptInput.trim().length > 0) {
      setPromptResult(true);
    }
  };

  const isMatchingQuery = (q: string) => {
    const lower = q.toLowerCase();
    return (
      lower.includes('confidential') ||
      lower.includes('clause') ||
      lower.includes('last') ||
      lower.includes('contract') ||
      lower.includes('agreement') ||
      lower.includes('three year') ||
      lower.includes('how long')
    );
  };

  const handleSaveDraft = () => {
    setSaveStatus('Draft saved to local workspace cache.');
    setTimeout(() => setSaveStatus(null), 3000);
  };

  const copyChecksum = () => {
    navigator.clipboard?.writeText(R2_INSTALLER_SHA256).catch(() => {});
    setCopiedSha(true);
    setTimeout(() => setCopiedSha(false), 2000);
  };

  return (
    <>
      {/* =====================================================================
       * 1. FULL-BLEED DUSK HERO WITH ARCHIVE-AT-DUSK BACKGROUND
       * ===================================================================== */}
      <section className="landscape-hero" id="home">
        <img
          src="/assets/archive-at-dusk.webp"
          alt=""
          className="landscape-image"
          fetchPriority="high"
        />

        <div className="wrap landscape-nav">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="site-brand"
            aria-label="GhostBrain Home"
          >
            <img
              src="/assets/logo.png"
              alt=""
              width={28}
              height={28}
              className="glyph"
            />
            <b>GhostBrain</b>
          </a>

          <nav aria-label="Public site">
            <a
              href="#showcase"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Desktop
            </a>
            <a
              href="#pricing"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Pricing
            </a>
            <a
              href="/remote"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/remote');
              }}
            >
              Remote
            </a>
            <a
              href="#workflow"
              className="nav-secondary"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('workflow')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Workflow
            </a>
            <a
              href="#hardware"
              className="nav-secondary"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('hardware')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Hardware
            </a>
            <a
              href="#security"
              className="nav-secondary"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('security')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Security
            </a>
            <a
              href="#companion"
              className="nav-secondary"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('companion')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Companion
            </a>
            <a
              href="#download"
              className="nav-secondary"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Download
            </a>
            <a
              href="#quickstart"
              className="nav-secondary"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('quickstart')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Quickstart
            </a>
          </nav>

          <a
            href="#download"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="btn primary public-cta"
          >
            Get GhostBrain
          </a>
        </div>

        <div className="wrap landscape-center">
          <div className="hero-platform">Private AI for Windows</div>
          <h1>
            Answers from<br />your own files.
          </h1>
          <p>Ask about documents on your PC and open the passage behind each answer.</p>

          <form onSubmit={handlePromptSubmit} className="landing-prompt">
            <label htmlFor="hero-question">Try the assistant</label>
            <input
              id="hero-question"
              name="question"
              autoComplete="off"
              maxLength={300}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ask a question about a sample file"
            />
            <div className="prompt-controls">
              <span>
                <FileText className="w-3.5 h-3.5 inline mr-1 text-[#304E37]" />
                Sample documents
              </span>
              <button
                type="button"
                onClick={handleUseSampleQuestion}
                className="prompt-sample-btn font-semibold"
                title="Show sample answer in 1 click"
              >
                Show sample answer
              </button>
              <button
                type="submit"
                aria-label="Show sample answer"
                className="prompt-send"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>

            {promptResult && (
              <div className="landing-result" role="status">
                {isMatchingQuery(promptInput) ? (
                  <>
                    <div className="flex items-center gap-2 text-[#304E37] font-semibold mb-1">
                      <Check className="w-4 h-4 text-[#304E37]" />
                      <span>Verified Citation Found</span>
                    </div>
                    <p className="text-sm text-[#20241E] leading-relaxed">
                      The confidentiality clause lasts <strong>three years</strong> from the agreement's effective date. It covers project documentation and proprietary materials.
                    </p>
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-[#525D51]">Source: Studio agreement.docx · Section 8.1</span>
                      <a
                        href="#showcase"
                        onClick={(e) => {
                          e.preventDefault();
                          document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="text-[#304E37] font-semibold underline underline-offset-2 hover:text-[#203626]"
                      >
                        Explore in desktop showcase ↓
                      </a>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-[#7A6321] font-semibold mb-1">
                      <Sparkles className="w-4 h-4 text-[#7A6321]" />
                      <span>No matching passage in sample files</span>
                    </div>
                    <p className="text-xs text-[#525D51] leading-relaxed">
                      "{promptInput}" is not covered in <code>Studio agreement.docx</code>. Try the preset sample question to see local citation extraction in action:
                    </p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleUseSampleQuestion}
                        className="text-xs font-semibold px-2.5 py-1.5 rounded-md bg-[#EAE8DD] hover:bg-[#DDD9CB] text-[#20241E] inline-flex items-center gap-1.5 transition"
                      >
                        <span>Show sample answer for: "How long does the confidentiality clause last?"</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </form>
        </div>

        <a
          className="hero-down"
          href="#showcase"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          Explore the desktop <ChevronDown className="w-4 h-4 inline ml-1" />
        </a>
      </section>

      {/* =====================================================================
       * 2. DESKTOP WORKSTATION SHOWCASE (#showcase)
       * ===================================================================== */}
      <section id="showcase" className="landscape-showcase">
        <div className="wrap">
          <div className="section-lead">
            <h2>From question to source.</h2>
            <p>Chat in the center. Read and edit a draft from Knowledge on the right.</p>
          </div>

          <div className="concept-showcase" aria-label="GhostBrain desktop workspace preview">
            <div className="app-frame three-pane dark">
              <aside className="desk-rail">
                <a className="desk-brand" href="#showcase" aria-label="GhostBrain Assistant">
                  <img src="/assets/logo.png" className="glyph" alt="" width={24} height={24} />
                  <span>GhostBrain</span>
                </a>
                <nav className="side-nav" aria-label="Desktop workspace">
                  <button
                    type="button"
                    className="btn work-tab"
                    aria-current={deskNav === 'assistant' ? 'page' : undefined}
                    onClick={() => setDeskNav('assistant')}
                  >
                    <MessageSquare className="ico" />
                    <span>Assistant</span>
                  </button>
                  <button
                    type="button"
                    className="btn work-tab"
                    aria-current={deskNav === 'knowledge' ? 'page' : undefined}
                    onClick={() => setDeskNav('knowledge')}
                  >
                    <Folder className="ico" />
                    <span>Knowledge</span>
                  </button>
                  <button
                    type="button"
                    className="btn work-tab"
                    aria-current={deskNav === 'activity' ? 'page' : undefined}
                    onClick={() => setDeskNav('activity')}
                  >
                    <Cpu className="ico" />
                    <span>Activity</span>
                  </button>
                  <button
                    type="button"
                    className="btn work-tab"
                    aria-current={deskNav === 'devices' ? 'page' : undefined}
                    onClick={() => setDeskNav('devices')}
                  >
                    <Monitor className="ico" />
                    <span>Devices</span>
                  </button>
                  <button
                    type="button"
                    className="btn work-tab"
                    aria-current={deskNav === 'settings' ? 'page' : undefined}
                    onClick={() => setDeskNav('settings')}
                  >
                    <Sliders className="ico" />
                    <span>Settings</span>
                  </button>
                </nav>
                <div className="side-bottom">
                  <button type="button" className="btn work-tab">
                    <Layers className="ico" />
                    <span>First-run setup</span>
                  </button>
                  <div className="side-status">
                    <Lock className="ico" /> <span>Local workspace</span>
                  </div>
                </div>
              </aside>

              <div className="workbar">
                <div className="work-location">
                  <span>Workspace</span>
                  <ArrowRight className="ico" />
                  <strong>Assistant</strong>
                </div>
                <div className="workbar-right">
                  <span className="demo-label">Design preview</span>
                  <span className="controls" aria-hidden="true">— &nbsp; □ &nbsp; ×</span>
                </div>
              </div>

              <section className="work-surface light" aria-label="Workspace content">
                <div className="desktop-content focus-chat">
                  <div className="focus-top">
                    <div>
                      <span className="mono">Assistant</span>
                      <h2>Confidentiality review</h2>
                    </div>
                    <div className="work-actions">
                      <button className="btn knowledge-toggle" type="button">
                        <Folder className="ico" /> Files
                      </button>
                      <button className="btn secondary" type="button" onClick={() => setPromptInput('')}>
                        New chat +
                      </button>
                    </div>
                  </div>

                  <div className="focus-thread">
                    <div className="focus-prompt">
                      <span className="thread-key">You</span>
                      <h3>How long does the confidentiality clause last?</h3>
                    </div>
                    <div className="focus-response">
                      <div className="thread-key">
                        <img src="/assets/logo.png" className="glyph" alt="" width={16} height={16} />
                        <span>GhostBrain</span>
                        <span className="ml-auto text-xs text-[#6c7769] font-normal">Sample answer</span>
                      </div>
                      <p>
                        The confidentiality clause lasts <strong>three years</strong> from the agreement's effective date. It covers project documentation and proprietary materials.
                      </p>
                      <button className="citation" type="button" onClick={() => setSelectedFile(0)}>
                        1 · Studio agreement, Section 8.1 →
                      </button>
                    </div>
                  </div>

                  <div className="composer">
                    <input placeholder="Ask about your files…" readOnly />
                    <button className="btn primary icon" type="button" aria-label="Send">
                      <ArrowUp className="ico" />
                    </button>
                  </div>
                </div>
              </section>

              <aside className="knowledge-rail light" id="work-knowledge" aria-label="Knowledge file panel">
                <div className="knowledge-head">
                  <div>
                    <h2>Knowledge</h2>
                    <p>Sample files</p>
                  </div>
                </div>

                <div className="file-list" aria-label="Sample files">
                  <button
                    type="button"
                    className="file-item"
                    aria-pressed={selectedFile === 0}
                    onClick={() => {
                      setSelectedFile(0);
                      setDraftContent('Both parties agree to keep project documentation and proprietary materials confidential for three years from the effective date. Processed 100% offline.');
                    }}
                  >
                    <FileText className="ico" />
                    <span>
                      <strong>Studio_Agreement.docx</strong>
                      <small>DOCX · Legal Contracts</small>
                    </span>
                    <ArrowRight className="ico" />
                  </button>
                  <button
                    type="button"
                    className="file-item"
                    aria-pressed={selectedFile === 1}
                    onClick={() => {
                      setSelectedFile(1);
                      setDraftContent('All patient intake records, diagnostic charts, and clinical guidelines must remain encrypted on physical local media with zero outbound telemetry.');
                    }}
                  >
                    <FileText className="ico" />
                    <span>
                      <strong>Clinic_Compliance_Manual.pdf</strong>
                      <small>PDF · Medical Compliance</small>
                    </span>
                    <ArrowRight className="ico" />
                  </button>
                </div>

                <article className="file-preview">
                  <header>
                    <span className="file-section">{selectedFile === 0 ? 'Section 8.1' : 'Section 4.2'}</span>
                    <h3>{selectedFile === 0 ? 'Confidentiality' : 'Air-Gap Protocol'}</h3>
                  </header>
                  <div className="file-tools" aria-label="File preview mode">
                    <button
                      type="button"
                      aria-pressed={!editMode}
                      onClick={() => setEditMode(false)}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      aria-pressed={editMode}
                      onClick={() => setEditMode(true)}
                    >
                      Edit draft
                    </button>
                  </div>
                  {editMode ? (
                    <form
                      className="sample-editor"
                      onSubmit={(e) => {
                        e.preventDefault();
                        setEditMode(false);
                        setSavedDraft(true);
                        setTimeout(() => setSavedDraft(false), 2500);
                      }}
                    >
                      <label htmlFor="draft-text">Sample excerpt</label>
                      <textarea
                        id="draft-text"
                        rows={5}
                        value={draftContent}
                        onChange={(e) => setDraftContent(e.target.value)}
                      />
                      <p>Draft edits stay in this preview.</p>
                      <div className="btns">
                        <button className="btn primary" type="submit">
                          Save draft
                        </button>
                        <button
                          className="btn"
                          type="button"
                          onClick={() => setEditMode(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="preview-copy">
                        {selectedFile === 0 ? (
                          <>
                            Both parties agree to keep project documentation and proprietary materials confidential for{' '}
                            <mark>three years from the effective date</mark>. Processed 100% offline.
                          </>
                        ) : (
                          <>
                            All patient intake records, diagnostic charts, and clinical guidelines must remain encrypted on physical disk with{' '}
                            <mark>zero outbound network telemetry</mark>.
                          </>
                        )}
                      </div>
                      <div className="file-foot" role="status">
                        {savedDraft ? 'Sample draft saved.' : 'Air-gapped excerpt'}
                      </div>
                    </>
                  )}
                </article>
              </aside>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 3. WORKFLOW & HOW IT WORKS SECTION (#workflow)
       * ===================================================================== */}
      <section id="workflow" className="landscape-workflow py-20 bg-[#111412] border-t border-[#353E36]">
        <div className="wrap workflow-grid">
          <div>
            <span className="section-kicker">Interactive Workflow</span>
            <h2>Instant Recall. Invisible Footprint.</h2>
            <p className="text-[#A4B3A2] mb-6 text-base leading-relaxed">
              Point GhostBrain at your local directory. It vectorizes thousands of PDFs and documents into a secure local database instantly, bypassing the cloud entirely.
            </p>
            <div>
              <details open>
                <summary>Choose your local directory</summary>
                <p>Open Knowledge on your PC and select any litigation, research, or patient folder. Indexing runs 100% locally on your machine.</p>
              </details>
              <details>
                <summary>Trace every verified citation</summary>
                <p>Open a citation beside the conversation to read the exact passage in context, complete with document provenance.</p>
              </details>
              <details>
                <summary>Stateless mobile pairing</summary>
                <p>Tunnel into your local workspace securely with ephemeral QR handshakes. When severed, zero data remains on the phone.</p>
                <a
                  href="/remote"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/remote');
                  }}
                >
                  Preview phone pairing &rarr;
                </a>
              </details>
            </div>
          </div>

          {/* Right Card: Archive File Citation Excerpt */}
          <div className="archive-file">
            <div className="archive-excerpt">
              <span>
                <FileText className="w-3.5 h-3.5 inline mr-1 text-[#304E37]" />
                Studio_Agreement.docx
              </span>
              <h3>Confidentiality</h3>
              <p>
                Both parties agree to keep project documentation and proprietary materials confidential for{' '}
                <mark>three years from the effective date</mark>. Processed 100% offline.
              </p>
              <small>Sample document · Section 8.1 · Air-Gapped</small>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 4. HARDWARE SECTION (#hardware)
       * ===================================================================== */}
      <section className="public-segment hardware-section" id="hardware">
        <div className="wrap segment-grid">
          <div>
            <span className="section-kicker">Hardware</span>
            <h2>Adaptive Silicon Profiling.</h2>
            <p>
              Engineered to run smoothly on the hardware you already own, capping memory usage to protect your multitasking workflow.
            </p>
            <a
              href="#download"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              See Windows setup ↘
            </a>
          </div>
          <dl className="capability-list">
            <div>
              <dt>Rapid Cryptographic Indexing</dt>
              <dd>Leverage BLAKE3 hashing to instantly pinpoint matching passages without spinning up heavy language models. Turn messy Downloads folders and quarterly reports into a searchable workspace in seconds.</dd>
            </div>
            <div>
              <dt>CPU-First Inference</dt>
              <dd>Whisper-quiet processing designed to run efficiently on standard 8GB and 16GB office laptops. No dedicated gaming hardware or IT department required.</dd>
            </div>
            <div>
              <dt>Memory &amp; Storage Respect</dt>
              <dd>GhostBrain caps its memory usage dynamically so you can keep your spreadsheets, emails, and browser tabs open. Keep your primary OS drive clean by routing storage directly to secondary drives.</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* =====================================================================
       * 5. SECURITY SECTION (#security)
       * ===================================================================== */}
      <section className="public-segment security-section" id="security">
        <div className="wrap segment-grid">
          <div>
            <span className="section-kicker">Security</span>
            <h2>Zero Telemetry. Total Sovereignty.</h2>
            <p>
              Built for strict legal and medical privacy requirements. Passes compliance audits by default because the network connection is mathematically severed.
            </p>
            <a
              href="/remote"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/remote');
              }}
            >
              See how remote access works ↘
            </a>
          </div>
          <div className="security-steps">
            <div>
              <Folder className="ico text-[#304E37]" />
              <div>
                <b>Air-Gapped Ingestion</b>
                <p>Your litigation notes, financial PDFs, and patient intake guidelines are parsed, chunked, and stored strictly on your physical disk. Zero cloud processing means zero risk of external data breaches.</p>
              </div>
            </div>
            <div>
              <Search className="ico text-[#304E37]" />
              <div>
                <b>Offline Cryptographic Licensing</b>
                <p>Validate your Pro or Clinic Air-Gap license entirely offline via Ed25519 signatures. No always-online DRM, and no background servers tracking your usage.</p>
              </div>
            </div>
            <div>
              <Phone className="ico text-[#304E37]" />
              <div>
                <b>Stateless Mobile Relay</b>
                <p>Need remote access? Ephemeral QR handshakes ensure your desktop remains the brain, passing zero permanent data to your mobile network.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 6. MOBILE COMPANION SECTION (#companion)
       * ===================================================================== */}
      <section className="public-segment companion-section" id="companion">
        <div className="wrap segment-grid">
          <div>
            <span className="section-kicker">Mobile companion</span>
            <h2>Mobile Access. Desktop Fortress.</h2>
            <p>
              Tunnel into your local workspace securely. Your files stay on your PC, and when you sever the desktop connection, the bridge vanishes instantly leaving zero traces on your mobile device.
            </p>
            <a
              href="/remote"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/remote');
              }}
              className="btn primary"
            >
              See how remote access works ↗
            </a>
          </div>
          <div className="companion-preview">
            <img
              loading="lazy"
              width={390}
              height={800}
              src="/assets/screens/remote-chat.png"
              alt="Approved mobile chat with a source card"
            />
            <img
              loading="lazy"
              width={390}
              height={800}
              src="/assets/screens/remote-source.png"
              alt="Approved mobile source detail with a highlighted passage"
            />
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 7. PRICING SECTION (#pricing)
       * ===================================================================== */}
      <section className="public-segment price-section" id="pricing">
        <div className="wrap">
          <div className="section-lead">
            <span className="section-kicker">Pricing</span>
            <h2>Find your plan.</h2>
            <p>Compare GhostBrain's desktop and companion plan categories.</p>
          </div>

          <div className="plans">
            <article className="plan">
              <span className="tag tint">Free Starter</span>
              <h2>Free</h2>
              <p>Start with the local desktop workspace.</p>
              <div className="price">
                $0 <small>/ forever</small>
              </div>
              <ul>
                <li><Check className="ico" />1 watched folder</li>
                <li><Check className="ico" />Fast local hybrid search (&lt;20ms)</li>
                <li><Check className="ico" />Cited paragraph answers</li>
                <li><Check className="ico" />100% offline &amp; zero telemetry</li>
              </ul>
              <a
                href="#download"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('download')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="btn"
              >
                Download for Windows &rarr;
              </a>
            </article>

            <article className="plan lead">
              <span className="tag tint">Most Popular</span>
              <h2>Personal Pro</h2>
              <p>For professionals &amp; founders with more files.</p>
              <div className="price">
                $49 <small>/ year</small>
              </div>
              <ul>
                <li><Check className="ico" />Unlimited watched folders &amp; drives</li>
                <li><Check className="ico" />In-place .docx &amp; .xlsx editing (.bak backups)</li>
                <li><Check className="ico" />All hardware engine performance tiers</li>
                <li><Check className="ico" />Offline cryptographic key via Dodo</li>
              </ul>
              <a
                href="/pricing"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/pricing');
                }}
                className="btn primary"
              >
                Get Personal Pro &rarr;
              </a>
            </article>

            <article className="plan">
              <span className="tag tint">Mobile Companion</span>
              <h2>Cloud+</h2>
              <p>Personal Pro with phone companion &amp; cloud co-processing.</p>
              <div className="price">
                $4 <small>/ month</small>
              </div>
              <ul>
                <li><Check className="ico" />Everything in Personal Pro</li>
                <li><Check className="ico" />Hosted /remote companion relay</li>
                <li><Check className="ico" />Zero-knowledge E2EE QR pairing</li>
                <li><Check className="ico" />Optional cloud co-processor with privacy guard</li>
              </ul>
              <a
                href="/pricing"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/pricing');
                }}
                className="btn"
              >
                Subscribe to Cloud+ &rarr;
              </a>
            </article>

            <article className="plan">
              <span className="tag tint">Air-Gap Enforced</span>
              <h2>Clinic Air-Gap</h2>
              <p>For law firms, healthcare, &amp; research labs.</p>
              <div className="price">
                $199 <small>/ year</small>
              </div>
              <ul>
                <li><Check className="ico" />Hard Air-Gap Lock (sockets disabled)</li>
                <li><Check className="ico" />AES-256 encrypted database storage</li>
                <li><Check className="ico" />Tamper-evident local audit logging</li>
                <li><Check className="ico" />Auditable air-gapped deployment architecture</li>
              </ul>
              <a
                href="/pricing"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/pricing');
                }}
                className="btn"
              >
                Get Clinic License &rarr;
              </a>
            </article>
          </div>

          <p className="price-note mt-8 text-center text-sm text-[#8E9B8A]">
            Already have a key? Open <strong>Settings &rarr; License &amp; Plan</strong> in the desktop app.
          </p>
        </div>
      </section>

      {/* =====================================================================
       * 8. WINDOWS & MACOS DOWNLOAD SECTION (#download)
       * ===================================================================== */}
      <section className="public-segment download-section" id="download">
        <div className="wrap">
          <div className="section-lead mb-6">
            <span className="section-kicker">Windows download</span>
            <h2>Air-Gapped Deployment in Minutes.</h2>
            <p>
              Download the self-contained Windows installer. No cloud configuration, no heavy dependencies—just install, select a folder, and experience an entirely private second brain.
            </p>
          </div>

          {/* Platform Cards: Windows 10/11 & macOS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PLATFORM_DOWNLOADS.map((platform) => (
              <div
                key={platform.id}
                className={`p-6 md:p-8 rounded-xl border flex flex-col justify-between ${
                  platform.status === 'available'
                    ? 'border-[#6B806D] bg-[#263229] shadow-xl'
                    : 'border-[#353E36] bg-[#1B201C] opacity-80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-base font-bold text-[#F5F3EE]">
                      <Monitor className="w-5 h-5 text-[#A7F3D0]" />
                      <span>{platform.name}</span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-mono text-xs font-semibold ${
                        platform.status === 'available'
                          ? 'bg-[#3D5C45] text-[#A7F3D0]'
                          : 'bg-[#111412] text-[#869282] border border-[#353E36]'
                      }`}
                    >
                      {platform.status === 'available' ? 'Available Now' : 'Coming Soon'}
                    </span>
                  </div>

                  <div className="mt-3 font-mono text-xs text-[#C0C5BC]">
                    Architecture: {platform.architecture}
                  </div>

                  {platform.status === 'available' ? (
                    <div className="mt-4 space-y-2">
                      <p className="text-sm text-[#D1D9CF]">
                        Includes Free Starter (50 queries for 1 watched folder). Self-contained NSIS installer with local search engine.
                      </p>
                      <div className="text-xs font-mono text-[#A7F3D0]">
                        File: {platform.filename} ({platform.size})
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 text-sm text-[#C0C5BC]">
                      macOS native build: Coming Soon (Universal binary for Apple Silicon and Intel).
                    </div>
                  )}
                </div>

                <div className="mt-8 pt-4 border-t border-[#4A634E]/60">
                  {platform.status === 'available' ? (
                    <div className="space-y-3">
                      <a
                        href={platform.downloadUrl}
                        download={platform.filename}
                        className="btn primary w-full text-center py-3 font-bold text-sm bg-[#F4F1EA] text-[#1A1E19] hover:bg-[#E8E4DA] rounded-full flex items-center justify-center gap-2 transition"
                      >
                        <Download className="w-4 h-4" />
                        <span>Download for Windows (x64)</span>
                      </a>
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#9BA898] pt-1">
                        <span>SHA-256 Checksum</span>
                        <button
                          type="button"
                          onClick={copyChecksum}
                          className="hover:text-white flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedSha ? 'Copied!' : 'Copy Hash'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3 rounded-full border border-[#353E36] bg-[#111412] text-xs font-mono text-[#869282] cursor-not-allowed"
                    >
                      macOS Build in Progress
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* 3-Step Offline Setup Guide */}
          <div className="mt-10 p-6 rounded-xl border border-[#353E36] bg-[#1B201C]">
            <div className="font-mono text-xs uppercase tracking-wider text-[#A7F3D0] mb-4">
              3-Step Offline Setup &amp; Activation
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-1">
                <div className="text-sm font-bold text-[#F5F3EE]">1. Run Installer</div>
                <p className="text-xs text-[#C0C5BC]">
                  Double-click the setup file to install GhostBrain on your Windows workstation. No admin rights required.
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-sm font-bold text-[#F5F3EE]">2. Choose Local Folders</div>
                <p className="text-xs text-[#C0C5BC]">
                  Add your project notes, contracts, or reference folders. Indexing runs 100% locally on your machine.
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-sm font-bold text-[#F5F3EE]">3. Ask Instant Questions</div>
                <p className="text-xs text-[#C0C5BC]">
                  Query your knowledge base with cited passages or connect your phone companion securely via local relay.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * 9. QUICKSTART SECTION (#quickstart)
       * ===================================================================== */}
      <section className="public-segment start-section" id="quickstart">
        <div className="wrap segment-grid">
          <div>
            <span className="section-kicker">Quickstart</span>
            <h2>Ask your first question.</h2>
            <p>Start with a small folder you already know.</p>
            <a
              href="/quickstart"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/quickstart');
              }}
              className="btn secondary"
            >
              Preview desktop setup ↗
            </a>
          </div>
          <ol className="start-list">
            <li>
              <b>Open GhostBrain</b>
              <p>Follow the first-run setup on your PC.</p>
            </li>
            <li>
              <b>Add a folder</b>
              <p>Wait for the desktop to index the files you selected.</p>
            </li>
            <li>
              <b>Check a citation</b>
              <p>Open the passage to see where the answer came from.</p>
            </li>
          </ol>
        </div>
      </section>

      {/* =====================================================================
       * 10. POLICIES SECTION
       * ===================================================================== */}
      <section className="public-segment policy-section" aria-labelledby="policies-title">
        <div className="wrap">
          <div className="section-lead">
            <h2 id="policies-title">Policies</h2>
            <p>
              Illustrative summaries for this design preview. The published policies govern use and purchases.
            </p>
          </div>
          <div className="policies">
            <article id="privacy">
              <h3>Privacy</h3>
              <p>Desktop processing, remote access, and purchases.</p>
            </article>
            <article id="terms">
              <h3>Terms</h3>
              <p>License scope, service availability, and billing.</p>
            </article>
            <article id="refunds">
              <h3>Refunds</h3>
              <p>Refund requests, cancellations, and support.</p>
            </article>
          </div>
        </div>
      </section>
    </>
  );
};
