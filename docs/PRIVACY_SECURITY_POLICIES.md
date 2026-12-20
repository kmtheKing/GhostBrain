# GhostBrain Privacy & Security Policies (Canonical Source)

> **Document Purpose:** Single source of truth for GhostBrain's plain-language **Privacy Policy** (Document 1) and **Security Policy & Architecture Disclosure** (Document 2), cross-checked directly against the GhostBrain v0.1.2 codebase (`apps/desktop`, `apps/relay`, `apps/dodo-signer`, `apps/web`, and `packages/core`).
>
> **Prepared for Integration Into:** Desktop App (`System → Privacy` / `PrivacyDashboard.tsx`), Website (`/privacy`, `/security`), Repository (`SECURITY.md`), and `/.well-known/security.txt`.
>
> **Effective Date:** December 20, 2026 · **Applies To:** GhostBrain Desktop v0.1.2 (Windows 10/11 x64), GhostBrain Website, Optional Remote Connectivity Service (`/remote`), and Licensing/Checkout Services.
>
> **Pre-Publication Placeholders:** Where legal identity details (registered entity name, postal address, dedicated `privacy@` / `security@` email addresses, and optional PGP key) are not stored in the repository, they are marked `[CONFIRM BEFORE PUBLISHING]` so no unverified contact address is published. Legal counsel should review final published text for your operating jurisdiction before commercial clinic sales.

---

# Document 1 — GhostBrain Privacy Policy

**Effective Date:** December 20, 2026 · **Last Updated:** December 20, 2026 · **Version:** 1.0 (aligned with GhostBrain Desktop v0.1.2)

GhostBrain is built on a simple principle: **your files belong on your computer, not on someone else's cloud.** You should be able to search, read, summarize, and edit sensitive office documents, client contracts, spreadsheets, or clinic notes without handing them to an online AI service or wondering who is tracking your work.

This Privacy Policy explains—in plain English, without burying you in legal jargon—what stays on your PC, what touches the internet only when you choose to use an online feature, what we never collect, and how to delete everything in seconds.

---

## 1. Plain-English Summary ("At a Glance")

| Category | What It Includes | Where It Lives / Goes |
| :--- | :--- | :--- |
| **Always stays on your PC** | Your original documents (`.docx`, `.xlsx`, `.pdf`, `.md`, `.txt`, `.csv`, etc.), folder indexes, keyword & vector search database (`brain.sqlite`), chat history, `.bak` backup copies, downloaded `Qwen3.5` AI models, diagnostic log (`app.log`), activity log (`activity-log.jsonl`), and your activated license key. | Strictly on your local Windows drive (original folders + `%APPDATA%\GhostBrain`). Never uploaded to GhostBrain servers. |
| **Touches the network only when relevant or opted in** | • **AI model downloads:** Downloading optional local `Qwen3.5` model weights when you click Download.<br>• **Optional Remote Connectivity (`/remote`):** Encrypted chat/note messages between your PC and a phone *only after* you scan/enter a pairing code and approve the device (plus a standby encrypted relay tunnel when online; see §4).<br>• **Update check:** Checking whether a newer desktop installer is available on launch (never auto-downloads).<br>• **Website / Purchase / License Claim:** Visiting our site, buying a paid plan in your browser, downloading the installer, or retrieving a newly purchased license key at `/claim`. | Direct HTTPS / WSS to the specific service listed in §5 (Hugging Face, Cloudflare Workers relay, update endpoint, GitHub Releases, or our Merchant of Record payment processor). |
| **What we never collect** | Document contents, file names, folder paths, search queries, AI prompts, AI answers, citations, quick notes, embeddings, analytics, usage telemetry, advertising identifiers, cookies for tracking, crash-report beacons, or payment card numbers. | **Nowhere.** GhostBrain Desktop contains zero telemetry SDKs and zero silent crash-uploaders. |

---

## 2. Scope & Who We Are

This Privacy Policy covers:
1. **GhostBrain Desktop App** (Windows 10/11 x64, version 0.1.2 and later).
2. **GhostBrain Website** (`https://ghostbrain.kamalmoayed.workers.dev`), including `/download`, `/quickstart`, `/hardware`, `/security`, `/privacy`, `/terms`, `/refunds`, and `/claim`.
3. **Optional Remote Connectivity Service** (`/remote` web companion and the blind relay at `wss://ghostbrain-relay.kamalmoayed.workers.dev`).
4. **Licensing & Purchases** (paid upgrades processed externally through our Merchant of Record payment processor and offline license verification).

**Data Controller / Developer Contact:**
- **Product:** GhostBrain (by VinHub Labs / `[CONFIRM REGISTERED LEGAL ENTITY NAME]`)
- **Privacy & Data Protection Inquiries:** `[CONFIRM DEDICATED PRIVACY EMAIL, e.g., privacy@yourdomain]`
- **Postal Address (for GDPR Art. 13 transparency):** `[CONFIRM BUSINESS ADDRESS]`
- **Billing & Receipt Support:** Reply directly to your order confirmation email from our Merchant of Record payment processor.
- **Public Code & Issue Tracker:** `https://github.com/kmtheKing/GhostBrain` *(do not post private documents or security vulnerabilities in public issues)*

*Note on Data Protection Officer (DPO):* Because GhostBrain Desktop does not collect or store user documents, chat logs, or behavioral telemetry on central servers, we do not process personal data at large scale for profiling or monitoring. You can reach us directly using the contact details above for any privacy question.

---

## 3. Local Data Processing & Storage (On Your PC)

When you use GhostBrain Desktop, all document processing happens exclusively on your own hardware:

- **Watched Folders (Your Original Files):** GhostBrain reads only the folders you explicitly add under **Workspace → Knowledge & Documents** (plus an optional first-run sample folder, `Welcome-Workspace`, created if no folder exists yet). It never scans the rest of your hard drive.
- **Local Application Data Directory:** On Windows, GhostBrain stores its private workspace files inside `%APPDATA%\GhostBrain` (or a custom directory if you configure the `GHOSTBRAIN_DATA_DIR` environment variable):
  - `data\brain.sqlite` *(with SQLite `-wal` / `-shm` companion files)* — Stores your local keyword search index (SQLite FTS5), local 256-dimension vector embeddings, document metadata, BLAKE3-256 content hashes (used to skip unchanged files and detect renames locally), chat timeline, watched folder paths, paired device records, app settings, and your encrypted license/relay secrets.
  - `models\` — Stores optional local `Qwen3.5` `.gguf` AI model files downloaded at your request (or your chosen custom model directory).
  - `Welcome-Workspace\GhostBrain-Quickstart-Guide.md` — First-run starter guide seeded locally so you can test search immediately.
  - `activity-log.jsonl` — A local JSON-lines log of recent workspace events (documents indexed, edits saved, searches run, model changes, and device pairing/revocation events), capped at approximately 500 entries. **Stays strictly on your PC.**
  - `logs\app.log` *(rotates to `app.log.1` at 5 MB)* — Local technical error and crash diagnostic log (timestamps, error messages, and stack traces). **Never uploaded anywhere.**
- **Local `.bak` Backups:** Whenever you save an in-place edit to an existing file (such as `.md`, `.txt`, `.docx`, `.xlsx`, `.xls`, `.xlsb`, or `.pdf`), GhostBrain writes via an atomic temporary file and automatically creates a `<filename>.bak` backup copy right next to the original file so you can always revert an unwanted change.
- **No AI Training:** Your documents, notes, and conversations are never uploaded to train GhostBrain models or any third-party AI models.
- **OS-Protected Secrets:** Your desktop relay identity private keys and your activated paid license key are stored in Windows-protected encrypted storage (`safeStorage` / Windows DPAPI).

> **Important Note About Local Disk Encryption:** While sensitive credentials (your license key and relay private keys) are encrypted using Windows DPAPI (`safeStorage`), GhostBrain v0.1.2 does **not** currently apply a separate SQLCipher database password to `brain.sqlite` itself. Your local index is protected by your Windows user account permissions and whatever disk encryption you enable on Windows (such as **BitLocker**). If you store confidential client, financial, or medical files on a laptop, we strongly recommend turning on Windows BitLocker or equivalent full-disk encryption.

---

## 4. Network Connections Explained

GhostBrain Desktop includes **zero telemetry, zero analytics SDKs, zero advertising trackers, and zero crash-report uploaders**. To be completely transparent, here is every outbound network connection the software can make:

| Connection | When It Happens | What Data Is Sent | Opt-In / Control |
| :--- | :--- | :--- | :--- |
| **AI Model Downloads** (`huggingface.co`) | Only when you explicitly click **Download** inside **AI Models** (to fetch `Qwen3.5-2B`, `Qwen3.5-4B`, or `Qwen3.5-9B` `.gguf` files). | Standard HTTPS file download request (your IP address and HTTP user-agent header `GhostBrain-Desktop/0.1.2`, visible to Hugging Face and its CDN). Zero documents or user data. | 100% optional and user-initiated. Can be paused, resumed, or deleted anytime. Search-only mode needs no download. |
| **Optional Remote Connectivity Service** (`wss://ghostbrain-relay.kamalmoayed.workers.dev`) | When your PC is online, GhostBrain Desktop maintains a lightweight standby WebSocket connection (`PING`/`PONG` keepalives every 25s) using a random session ID and device fingerprint so phone pairing works immediately when requested. **No document, filename, chat, or query is ever sent** unless you create a pairing invitation and explicitly approve a phone. | **Before pairing:** Only random session ID, device fingerprint, role (`desktop`), and keepalive pings (plus Cloudflare edge transport metadata like your IP address).<br>**During manual code pairing:** Only the **SHA-256 hash** of the temporary pairing code (max 10-minute TTL on the relay), never the plaintext code.<br>**After you approve a phone:** Only end-to-end encrypted `AES-256-GCM` ciphertext blobs that the relay cannot read. | No user data leaves your PC without pairing + Device Approval. Revoke any phone instantly in **Paired Devices**. Works offline with zero impact on local search/AI. |
| **Update Availability Check** (`https://updates.ghostbrain.app`) | On app launch, GhostBrain checks whether a newer version number is published (`autoDownload` is **off**). | Standard HTTPS GET request for update metadata (no documents, no license key, no user identifier). | Fails silently if offline, air-gapped, or blocked by a firewall. Updates are never downloaded automatically without action. |
| **Website, Installer & License Claim** | Only when *you* open your browser to visit our site, download the installer from GitHub Releases, buy a paid plan, or visit `/claim`. | **Website:** Zero tracking cookies or analytics scripts (loads display fonts from Google Fonts; see §5).<br>**Claim page (`/claim`):** Only your checkout payment reference (`payment_id`) to return your signed offline license key (available up to 7 days post-purchase). | 100% optional and browser-initiated. |
| **Developer-Only Optional Cloud Fallback** (`openrouter.ai`) | **Inactive in standard installations.** Code support exists solely for developers who manually supply an `OPENROUTER_API_KEY` environment variable (and is disabled whenever air-gap mode is signaled). | Nothing on standard end-user installs. GhostBrain ships with no cloud AI API key. | Never enabled by default; no UI option sends documents to OpenRouter in standard desktop use. |

---

## 5. Third-Party Services & Subprocessors

Because GhostBrain operates locally, third-party services touch **zero** of your documents. The limited infrastructure providers involved in optional online features, website hosting, downloads, and billing are:

| Provider / Role | Purpose | Data They May Process | Notes |
| :--- | :--- | :--- | :--- |
| **Cloudflare, Inc.** *(Website Hosting, Blind Relay & Temporary License Claim Storage)* | Hosts the GhostBrain website, runs the zero-knowledge Durable Object relay tunnel, and stores newly minted signed license keys for up to 7 days so customers can claim them. | Standard edge network routing metadata (IP address, request timestamp, TLS headers); for `/remote`: opaque ciphertext, random `sessionId`, device fingerprint, and ≤10-min SHA-256 pairing-code hashes; for `/claim`: `payment_id` lookup key + signed license token (7-day TTL). | Cannot decrypt `/remote` messages, never sees plaintext pairing codes, never stores files or chats. |
| **Dodo Payments** *(Merchant of Record — Billing & Payments)* | Processes paid upgrades, sales tax/VAT calculation, invoicing, subscription management, cancellations, and 14-day refunds. | Name, billing address, email, payment method details, tax information, and order/receipt records — collected directly on checkout under Dodo Payments' privacy policy and terms. | GhostBrain Desktop **never** receives or stores your card number or billing address. Only a payment reference, tier, expiry, and email are used to mint your offline license key. |
| **GitHub (Microsoft)** *(Installer Distribution & Optional Security Advisories)* | Hosts official GhostBrain Windows installer downloads via GitHub Releases (`github.com/kmtheKing/GhostBrain/releases`) and private security advisory submissions. | Standard HTTPS download logs / IP address when downloading an installer or submitting an issue/advisory. | Installer integrity can be verified offline with the published SHA-256 checksum. |
| **Hugging Face, Inc.** *(Optional Local AI Model Downloads)* | Hosts public open-weight `Qwen3.5` `.gguf` model files downloaded directly when you click **Download** in **AI Models**. | Standard HTTPS download request metadata (IP address, requested model filename, user-agent). | Never receives your files, prompts, chats, or license key. |
| **Google Fonts** *(Website Typography Only)* | Serves web fonts (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`) when visiting the GhostBrain marketing website in a browser. | Standard browser request headers (IP address, user-agent) when loading the website. | Website only — **not** loaded by GhostBrain Desktop. |

*Note on International Data Transfers:* Because Cloudflare, GitHub, Hugging Face, Google, and our Merchant of Record operate global infrastructure, metadata from optional online requests (such as visiting the website, buying a license, downloading a model, or using `/remote`) may transit servers outside your home country. Your actual documents never leave your PC.

---

## 6. Browser Storage on the Optional `/remote` Companion

If you open `https://ghostbrain.kamalmoayed.workers.dev/remote` in a phone or desktop browser, **no advertising or tracking cookies are set**. The web companion stores only functional data locally in your browser so pairing persists across refreshes:

- Your companion device's Ed25519 identity key (stored as a non-extractable key in **IndexedDB** `ghostbrain_crypto_v2` where supported, with a `localStorage` fallback).
- Your paired desktop's public key pin and fingerprint (`ghostbrain_remote_v2_desktop:...`), relay URL, and session ID.
- A temporary local outbox queue (`ghostbrain_remote_note_outbox:...`) if you tap **Send Note to PC** while offline — cleared automatically once delivered and acknowledged by your desktop.

Clicking **Disconnect / Forget** inside `/remote` (or clearing site data in your browser settings) deletes these browser records immediately.

---

## 7. Data Retention, Deletion & Your Privacy Rights

### Retention Summary
- **Local PC data (`brain.sqlite`, `activity-log.jsonl`, `logs\app.log`, `models\`, `.bak` files):** Kept solely on your device for as long as you choose. `activity-log.jsonl` auto-trims to ~500 entries; `app.log` rotates to one backup (`app.log.1`) at 5 MB.
- **Blind Relay ephemeral records:** Active encrypted WebSocket messages are forwarded in real time and **not** stored as chat history on the relay. Pairing directory entries hold only a SHA-256 hash + random session ID + desktop fingerprint for a **maximum of 10 minutes** and are deleted when looked up after expiry. A 3-strike pairing lockout counter persists inside the session object only to block brute-force guesses.
- **Temporary license claim cache (`/claim`):** Signed license tokens are stored with a strict **7-day (604,800-second) automatic expiration TTL**, after which they are automatically removed.
- **Payment & tax records:** Retained by our Merchant of Record payment processor strictly as required by financial, accounting, and tax laws.

### How to Delete Your Data (Instant Controls)
You have complete, immediate control without needing to email anyone or wait for a ticket:

1. **Remove a single folder:** Go to **Workspace → Knowledge & Documents** and remove the folder. GhostBrain stops watching it and deletes its index rows. *Your original files on disk are never deleted.*
2. **Clear chat history:** Clear your active conversation inside **Workspace → Assistant**.
3. **Revoke a paired phone:** Go to **System → Paired Devices**, choose the device, and click **Revoke access**. Access stops immediately.
4. **1-Click Local Data Reset:** Open **System → Settings → Advanced → Reset App Data… → Confirm Clean Reset**. This wipes all local conversations, indexed document chunks, vector embeddings, watched-folder links, paired devices, pairing sessions, settings, memory nodes, and `activity-log.jsonl`, returning GhostBrain to a clean first-run state. *Your original documents on disk and downloaded `.gguf` models are preserved.*
5. **Uninstall & complete manual removal:** By default, the Windows uninstaller keeps `%APPDATA%\GhostBrain` (`deleteAppDataOnUninstall: false`) so you do not accidentally lose settings or downloaded models. To erase *every* trace of GhostBrain data (including `brain.sqlite`, `logs\app.log`, `activity-log.jsonl`, and downloaded models) after uninstalling, delete the folder `%APPDATA%\GhostBrain` manually in File Explorer or PowerShell:
   ```powershell
   Remove-Item -LiteralPath "$env:APPDATA\GhostBrain" -Recurse -Force
   ```
6. **Billing / receipt data requests:** Use the order receipt link from our Merchant of Record payment processor, or contact us using the email listed in §2.

### Your Rights Under GDPR, UK GDPR, CCPA/CPRA & Global Privacy Laws
- **GDPR / UK GDPR (EEA, UK, Switzerland):** You have the rights of **access**, **rectification**, **erasure**, **restriction**, **data portability**, **objection**, and the right to **lodge a complaint** with your local Data Protection Authority (supervisory authority). Because your documents and chat logs stay exclusively on your PC, you can inspect, export, edit, or permanently erase them yourself at any time. For any order/email record held by our Merchant of Record or temporary `/claim` record (≤7 days), contact us via §2.
- **CCPA / CPRA (California Residents — Notice at Collection & 12-Month Look-Back):**
  - **Categories collected by GhostBrain directly:** None in Offline Desktop Mode. For optional online features, only limited *Internet/Network Activity* (transient TLS/IP routing metadata for update checks, model downloads, or relay transport) and *Commercial / Identifier* data when you purchase a paid license (payment reference and customer email processed via our Merchant of Record).
  - **Business purpose:** Delivering requested software updates, optional model downloads, optional encrypted remote relay routing, fraud prevention, and fulfilling purchased offline license keys.
  - **No Sale or Sharing:** GhostBrain **does not sell** and **does not share** (for cross-context behavioral advertising) your personal information, and has not done so in the past 12 months. We do not use sensitive personal information for inferring characteristics, and we do not engage in automated decision-making or profiling.
  - **Your CCPA Rights:** You have the right to **know**, **delete**, **correct**, **non-discrimination**, and to use an **authorized agent** to submit requests relating to personal information held by us (if any). Because we hold no user documents or tracking profiles, requests are quick and straightforward.
- **Other Regions (including India DPDP Act & Canada PIPEDA):** Equivalent rights to access, correct, delete, withdraw consent (stop using optional online features or revoke devices anytime), and raise privacy grievances apply via the contact details in §2.

---

## 8. Regulated Environments (Legal, Medical & Financial Professionals)

GhostBrain's local-first design helps everyday offices, freelancers, lawyers, accountants, and clinics reduce cloud exposure:

- **How it supports confidentiality:** Keeping contracts, privileged legal memos, financial spreadsheets, and intake notes on your own Windows PC—without uploading them to external cloud LLM APIs—helps organizations support their own **GDPR data minimization**, **attorney-client privilege / work-product confidentiality**, and **internal data-residency** workflows.
- **Honest Certification Disclosure:** GhostBrain does **not** currently hold formal external **HIPAA**, **SOC 2 Type II**, **ISO 27001**, **HITRUST**, or **FedRAMP** certifications or audit reports. GhostBrain is a general-purpose desktop document search and editing tool, **not** a certified medical device.
- **Your Responsibility as Data Controller / Covered Entity:** If you handle protected health information (PHI), client-privileged legal files, or regulated financial records, you remain responsible for securing the underlying Windows PC (including enabling **Windows BitLocker** full-disk encryption, strong OS passwords, OS security patches, physical lock controls, and encrypted backups).
- **Important HIPAA Warning for `/remote`:** Per U.S. HHS guidance, routing encrypted electronic protected health information (ePHI) through a third-party cloud relay can still require a Business Associate Agreement (BAA) even when the relay cannot decrypt the payload. **Do not transmit ePHI or patient-identifiable records over the optional `/remote` relay service unless a signed BAA is in place.**

---

## 9. Children's Privacy

GhostBrain is a productivity workspace designed for adults, office professionals, and businesses. It is not directed to children under 13 (or under 16 in the EEA), and we do not knowingly collect personal information from children. If you believe a child submitted personal information during a web checkout, please contact us so we can assist with deletion through our Merchant of Record.

---

## 10. Policy Updates

If GhostBrain's privacy practices change—for example, if we add an optional new cloud feature or update subprocessors—we will update this policy, revise the **Effective Date** and **Last Updated** timestamp above, and update the offline copy included in the desktop app. Material changes that affect server-side data handling will be highlighted clearly in release notes and in-app before taking effect. We review these disclosures at least once every 12 months.

---
---

# Document 2 — GhostBrain Security Policy & Architecture Disclosure

**Effective Date:** December 20, 2026 · **Version:** 1.0 (aligned with GhostBrain Desktop v0.1.2)

> *"Your computer stores and processes your knowledge. Your phone is a remote window into your desktop workspace. You control which device can connect."*

This Security Policy explains in clear terms how GhostBrain protects your files, how optional phone pairing is encrypted end-to-end, what GhostBrain does *and does not* protect against, how to verify your download, and how security researchers can responsibly report vulnerabilities.

---

## 1. Core Security Model

GhostBrain is engineered around **local-first isolation** and **zero-knowledge remote transport**:

1. **Local Execution:** Indexing, keyword/vector search, citation matching, document edits, and local `Qwen3.5` AI inference run directly inside your Windows PC—never inside a vendor-operated cloud AI cluster.
2. **Explicit Folder Boundaries:** GhostBrain can only read or write inside directories you specifically add. Path escapes, symlinks/junctions leaving your folder, hardlinks, and Windows alternate data streams are blocked by code.
3. **Least-Trust Companion Access:** Your phone stores no document archive. When you enable `/remote`, your phone acts as an encrypted remote window to your desktop—only after cryptographic pairing and Device Approval—and you can revoke it in one click.
4. **Offline-First Licensing:** Paid licenses are verified mathematically on your PC using a signed public-key token. There is no always-online DRM check or central license database tracking which files you open.

---

## 2. Three Operating Modes Compared

| Operating Mode | Default State | Network Role | Where Files & Chats Live | Key Safeguards |
| :--- | :--- | :--- | :--- | :--- |
| **1. Offline Desktop (Default)** | Active out of the box | Works completely offline (e.g., Airplane Mode). Local search, citations, edits, and downloaded `Qwen3.5` models require zero internet. | 100% on your PC (original folders + `%APPDATA%\GhostBrain`). | Zero telemetry; isolated worker process; sandboxed Electron UI; offline Ed25519 license verification. |
| **2. Local Workspace Index & `.bak` Protection** | Active for added folders | Strictly local filesystem operations. | Original files stay where you put them; index in `%APPDATA%\GhostBrain\data\brain.sqlite`; backups beside edited files as `<file>.bak`. | Folder allowlist (`path-authorizer.ts`), traversal/symlink/hardlink blocking, atomic `.tmp` + `fsync` writes, automatic `.bak` copy before edits. |
| **3. Optional Encrypted Remote Connectivity (`/remote`)** | Inactive until you pair a device | Standby WebSocket tunnel connects to Cloudflare relay; **zero documents or chats travel** until you pair & approve a device. | Desktop remains source of truth. Relay holds zero chats/files. Browser companion holds keys + optional offline Quick Note outbox only. | `X25519` ECDH + `Ed25519` signatures + `HKDF-SHA256` + `AES-256-GCM` E2EE; `SHA-256`-hashed pairing directory (≤10 min TTL); 3-strike lockout; instant revoke. |

---

## 3. Cryptography & Application Security Architecture

Every cryptographic claim below reflects the exact primitives implemented in `packages/core/src/crypto.ts`, `packages/core/src/hash.ts`, `apps/desktop/src/main/relay-client.ts`, `apps/desktop/src/main/licensing.ts`, `apps/relay/src/index.ts`, `apps/dodo-signer/src/index.ts`, and `apps/web/src/lib/relay-client.ts`:

### 3.1 Zero-Knowledge Remote Connectivity (`/remote`)

| Layer | Implemented Mechanism | Security Benefit |
| :--- | :--- | :--- |
| **Device Identity Keys** | **Ed25519** signing keypair + **X25519** key-exchange keypair per desktop. Desktop fingerprint = first 20 Base32 characters of `BLAKE3(ed25519_pub \|\| x25519_pub)`. Web companion uses Ed25519 (stored non-extractable in IndexedDB where supported) with SHA-256 public-key fingerprint. | Prevents server-side impersonation; peers cryptographically pin each other's public keys after pairing. |
| **Pairing Code & Directory** | Temporary 8-character code (`GB-XXXX-XXXX`, excluding ambiguous `0`/`1`/`I`/`O`), **5-minute (300s)** expiry on desktop. Only the **SHA-256 hash** (`codeHash`) is sent to the relay's `/pair/register` directory, capped at a **10-minute max TTL**, never the plaintext code. QR links pass the code inside the URL `#` fragment (which browsers do not transmit in HTTP requests to the web host). | Relay never learns plaintext pairing codes; expired entries are deleted on lookup. |
| **Pairing Proof & Brute-Force Protection** | **PBKDF2-HMAC-SHA256 (600,000 iterations)** + **HMAC-SHA256** transcript binding (`GB2_PAIR\|...`). Plaintext pairing codes on the WebSocket are rejected in code. **3-strike lockout** deletes the pairing invitation locally and persists failure counts per peer fingerprint on the relay Durable Object. | Blocks eavesdropping, MITM code replay, and online guessing attacks against short pairing codes. |
| **Session Key Exchange** | Fresh ephemeral **X25519 ECDH** per connection, mutually signed with **Ed25519**, followed by **HKDF-SHA256** deriving separate directional 256-bit keys (`ghostbrain/v1/client-to-server` and `ghostbrain/v1/server-to-client`). | Provides per-session forward secrecy and domain separation between inbound and outbound traffic. |
| **Authenticated Encryption** | **AES-256-GCM** with 12-byte directional monotonic nonces (`[c2s\0 \| s2c\0][uint64_be counter]`) and 128-bit (16-byte) authentication tags. Tag verification runs **before** nonce and replay-counter validation (*nonce-after-tag*). | Prevents tampering, message reordering, replay attacks, and unauthenticated side-channel oracles. |
| **Transport & Framing Guards** | Encrypted over **WSS (TLS)**; max **5 concurrent clients** per session; max **8 MB** per frame; sender fingerprint validated against the authenticated socket identity; clients cannot spoof `PEER_STATUS` frames; unencrypted application frames (`SYNC_INIT`, etc.) are rejected. | Prevents session hijacking, frame spoofing, and resource-exhaustion abuse. |
| **Instant Revocation** | Revoking a device marks it `revoked` in SQLite, immediately sends an encrypted `REVOKED` frame, wipes active session keys from RAM, and refuses future handshakes until a brand-new pairing invitation is approved. | Immediate kill-switch if a phone is lost, stolen, or no longer trusted. |

#### What the Blind Relay Can & Cannot See

| Data Type | Visible to Relay / Cloudflare Edge? |
| :--- | :--- |
| Document contents, PDFs, Word/Excel files, `.bak` backups | **No** (never leave your PC except cited excerpts inside E2EE chat replies) |
| Plaintext chat questions, AI answers, citations, Quick Notes | **No** (end-to-end encrypted via `AES-256-GCM`) |
| Plaintext 8-character pairing code (`GB-XXXX-XXXX`) | **No** (only SHA-256 `codeHash` for manual lookup, max 10-min TTL) |
| Private identity keys or session decryption keys | **No** (never leave user devices) |
| Random `sessionId`, device fingerprint, role (`desktop`/`mobile`), online/offline status, frame size/timing, IP address | **Yes** (transient transport metadata required to route WebSocket connections and enforce rate/capacity limits) |

### 3.2 Offline Licensing & Webhook Security
- **Ed25519 Offline Verification:** Paid license tokens use the format `GB1.<base64url_payload>.<base64url_signature>`. GhostBrain Desktop verifies the 64-byte **Ed25519** signature locally using Node's native `crypto.verify` against an embedded public key—no internet connection needed after activation.
- **Webhook Integrity:** Purchase fulfillment webhooks from our Merchant of Record are verified with **HMAC-SHA256** constant-time signature validation and a **5-minute (300-second)** timestamp tolerance window to prevent forged or replayed license minting.
- **Temporary Claim Window:** Newly minted signed tokens are cached for **7 days (604,800s)** under the checkout payment reference so customers can retrieve them at `/claim`, then auto-expire.

### 3.3 Desktop Application & Filesystem Hardening
- **Electron Process Isolation:** Renderer runs with `sandbox: true`, `contextIsolation: true`, and `nodeIntegration: false`.
- **Content Security Policy (CSP):** Production builds enforce `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws:;`.
- **Permission Denial & Safe Links:** `setPermissionRequestHandler` denies all browser permissions (camera, microphone, geolocation, notifications) by default. External URLs open in the OS browser via `shell.openExternal`, preventing untrusted pages from loading inside the privileged app frame.
- **Isolated Worker Process:** Document parsing, indexing, embeddings, and local `Qwen3.5` inference execute inside a separate forked child process (`rag-worker.js`) with a **2,048 MB OS RAM safety reserve** and emergency model-unload watchdog to prevent system freezes.
- **Filesystem Containment (`path-authorizer.ts` & `safe-write.js`):** Rejects `..` path traversal, Windows alternate data streams and UNC namespace escapes, symlinks/reparse points/directory junctions escaping watched roots, and hard-linked files (`nlink !== 1`). Edits write atomically via `.tmp` + `fsync` + rename with automatic `<filename>.bak` backup and lock-error rollback.
- **Content Integrity Hashing:** Streaming **BLAKE3-256** (64 KB chunks) tracks document changes and renames locally without modifying source files.
- **Local Secret Storage:** Relay identity private keys and license tokens are protected with Windows DPAPI (`safeStorage`).

---

## 4. Threat Model & Known Boundaries

Honest security means stating clearly what GhostBrain protects against **and** where the user's operating system takes over.

### What GhostBrain Protects Against
- **Cloud AI data leakage:** Documents and queries stay on your PC instead of being sent to external cloud LLM APIs.
- **Silent tracking or telemetry harvesting:** No analytics, ad SDKs, or silent crash-report uploads exist in the desktop app.
- **Compromised or curious relay operator:** Even if the Cloudflare relay were monitored or subpoenaed, active remote sessions contain only `AES-256-GCM` ciphertext and pairing lookup holds only short-lived `SHA-256` code hashes.
- **Directory-escape & symlink attacks on indexed folders:** Unauthorized paths outside watched folders are rejected before reading or writing.
- **Accidental file corruption during edits:** Atomic writes plus sibling `.bak` backups protect original documents.
- **Tampered or forged license keys:** Invalid signatures or expired tokens are mathematically rejected offline.

### Known Boundaries & Shared Responsibilities (What GhostBrain Cannot Protect Against Alone)
- **Compromised Windows PC / OS-level malware / physical theft:** If an attacker already has access to your unlocked Windows account, administrator rights, or a keylogger/spyware on your PC, they can read files inside your folders and inside `%APPDATA%\GhostBrain`.
- **Unencrypted SQLite database file at rest:** As disclosed in Document 1 §3, `brain.sqlite` in v0.1.2 is not yet encrypted with a separate SQLCipher key (only DPAPI-wrapped secrets are encrypted at rest). **Enable Windows BitLocker (or equivalent full-disk encryption)** on any device holding sensitive business, legal, or medical files.
- **Stolen or compromised paired phone:** Anyone who unlocks a phone that is already paired with your desktop can query your workspace until you click **Revoke access** in **System → Paired Devices**. Keep device screen locks enabled and revoke old devices promptly.
- **AI output accuracy:** Local AI models can misread tables, miss clauses, or fabricate details even when citing passages. Always click the `[S1]`–`[S4]` citation to verify critical facts in the source document before acting on them.
- **Availability / Denial of Service:** The optional free-tier Cloudflare relay can experience transient rate limits, latency, or outages; your offline desktop workspace remains unaffected.
- **External certification status:** GhostBrain does **not** currently hold third-party HIPAA, SOC 2 Type II, ISO 27001, or HITRUST certifications, and has not undergone a published independent third-party penetration test / cryptographic audit.

---

## 5. Secure Update & Installer Integrity

Every official GhostBrain Windows release is published on **GitHub Releases** with a verifiable SHA-256 checksum.

- **Current Release:** `GhostBrain-Setup-0.1.2.exe` (`141.0 MB` / `147,815,316 bytes`)
- **Official Download:** `https://github.com/kmtheKing/GhostBrain/releases/download/v0.1.2/GhostBrain-Setup-0.1.2.exe`
- **SHA-256 Checksum:**
  ```text
  ea4e724812ade26225fc4bd498dc5f057bf8dc5e4e3a6a8e48a2f3b1028cc744
  ```

### How to Verify Before Running (Windows PowerShell)
```powershell
Get-FileHash "GhostBrain-Setup-0.1.2.exe" -Algorithm SHA256
```
Compare the output (case-insensitive) to the exact checksum above before running the installer. If the hashes do **not** match, do not run the file—delete it and download again from the official release URL.

### Windows SmartScreen Notice
Because GhostBrain v0.1.2 is a new independent desktop release without long-term Microsoft SmartScreen download reputation, Windows may display *"Windows protected your PC"*. After verifying that your SHA-256 hash matches the official checksum above, click **More info → Run anyway** if you choose to proceed.

### Update Checks & Local AI Model Downloads
- On startup, GhostBrain performs a passive update-availability check (`https://updates.ghostbrain.app`, `autoDownload = false`). It never installs an update silently behind your back.
- Optional `Qwen3.5` `.gguf` downloads verify the `GGUF` magic header (version 2 or 3) and exact catalog byte length before activating the file (and verify SHA-256 when a pinned catalog digest is present).

---

## 6. Responsible Vulnerability Disclosure Policy

We welcome good-faith security research to help keep GhostBrain users safe.

### Supported Versions
| Version | Status |
| :--- | :--- |
| `0.1.2` (latest Windows release) | Supported — security patches released as updates |
| `< 0.1.2` | Unsupported — please upgrade to the latest release |

### How to Report a Vulnerability (Private Channels Only)
**Please do not open a public GitHub issue or social media post for security vulnerabilities.** Report privately through:
1. **GitHub Private Security Advisory (Preferred):** `https://github.com/kmtheKing/GhostBrain/security/advisories/new`
2. **Direct Security Email:** `[CONFIRM DEDICATED SECURITY EMAIL, e.g., security@yourdomain]` *(PGP key: `[OPTIONAL — ATTACH BEFORE PUBLISHING]`)*

To help us reproduce and fix issues quickly, please include:
- A clear description of the vulnerability and potential impact.
- Affected component/version (e.g., Desktop `0.1.2`, Relay, `/remote`, `/claim`, or Installer).
- Step-by-step reproduction instructions, proof of concept, or minimal test case.
- Any screenshots or sanitized logs *(never include real confidential user documents or live private keys)*.

### In Scope vs. Out of Scope
- **In Scope:** GhostBrain Desktop (`apps/desktop`), path-authorization / sandbox bypasses, Electron IPC / CSP escapes, cryptographic protocol or pairing flaws (`packages/core`, `apps/relay`, `apps/web/src/lib/relay-client.ts`), offline license signature bypasses (`apps/desktop/src/main/licensing.ts`, `apps/dodo-signer`), and `/claim` authorization bugs.
- **Out of Scope:** Denial-of-service (DoS) / flooding against free-tier Cloudflare endpoints, social engineering or phishing of maintainers/users, physical theft of unlocked user devices, or vulnerabilities solely inside third-party services (report those directly to Cloudflare, GitHub, Hugging Face, or our Merchant of Record).

### Response Targets
- **Initial Acknowledgment:** Within **72 hours** (3 business days) of receiving your report.
- **Triage & Severity Assessment:** Within **7 business days**.
- **Critical Severity Remediation Target:** Within **30 days** (sooner where feasible).
- **High / Medium Coordinated Disclosure Window:** Standard **90-day** coordinated disclosure timeline; we will communicate openly if a complex architectural fix requires more time.
- **Recognition:** With your permission, we will gladly credit you in the release notes / security advisory once a fix ships. *(Note: GhostBrain does not currently run a paid bug bounty program.)*

### Good-Faith Safe Harbor
If you conduct security research in good faith—staying strictly within scope, avoiding destruction or degradation of services, never accessing/modifying/exfiltrating other users' data beyond the minimum needed to prove a vulnerability, never attempting extortion, and giving us reasonable time to remediate before public disclosure—we will consider your research **authorized**, will **not** initiate or support civil or criminal legal action against you, and will clarify authorization if a third-party infrastructure provider inquiries about good-faith testing complying with this policy.

### Machine-Readable Discovery (`security.txt` — RFC 9116)
Before publishing the final web policy, host the following template at `https://ghostbrain.kamalmoayed.workers.dev/.well-known/security.txt` (`Content-Type: text/plain; charset=utf-8`) and update `Expires` annually:

```text
Contact: https://github.com/kmtheKing/GhostBrain/security/advisories/new
# Contact: mailto:[CONFIRM-SECURITY-EMAIL]
Expires: 2027-12-20T00:00:00.000Z
Preferred-Languages: en
Canonical: https://ghostbrain.kamalmoayed.workers.dev/.well-known/security.txt
Policy: https://ghostbrain.kamalmoayed.workers.dev/security
```

---

## Appendix — Codebase Fact-Check Notes (Internal Engineering Reference)

*During cross-checking of v0.1.2, the following minor wording mismatches were found between existing marketing/UI copy and actual v0.1.2 code. This canonical policy uses only the 100% accurate codebase facts; consider aligning those strings after the current release build completes:*

1. **SQLite encryption at rest (`brain.sqlite`):** `better-sqlite3-multiple-ciphers` is installed, and DPAPI (`safeStorage`) protects `relay_identity_v2` and `license_token_enc`, **but `apps/desktop/src/main/db/index.ts` does not yet invoke a SQLCipher `key` pragma.** Existing strings in `SecondaryPages.tsx` ("Encrypted SQLite Index"), `siteData.ts` ("AES-256 encrypted local knowledge database"), and the seeded Quickstart guide in `index.ts` ("encrypted local SQLite database") overstate this until a key pragma is implemented.
2. **Standby relay connection on desktop boot:** `apps/desktop/src/main/index.ts` calls `RelayClient.getInstance().start()` automatically on launch (connecting an idle standby WebSocket with random session ID and `PING`/`PONG` keepalives, sending zero documents/chats). Marketing copy saying zero network sockets open or "Hard Air-Gap Lock (outbound network disabled)" should either be paired with an actual startup/air-gap toggle in Desktop or rephrased honestly.
3. **Update check URL on startup:** `index.ts` runs `autoUpdater.checkForUpdates()` against `https://updates.ghostbrain.app` (`autoDownload = false`). Worth mentioning in UI Privacy disclosures alongside Hugging Face and `/remote`.
4. **`.bak` backup naming:** `safe-write.js` writes `<filename>.bak` (single sibling backup overwritten on subsequent saves), whereas `siteData.ts` currently describes it as a "timestamped .bak snapshot".
5. **Model SHA-256 pinning:** `model-installer.js` verifies GGUF magic header + exact catalog `sizeBytes` and supports SHA-256 verification when `entry.sha256` is populated, though `MODEL_CATALOG` entries currently omit a pinned `sha256` field.
6. **Optional `OPENROUTER_API_KEY` env-var path:** `rag-worker.js` retains a developer env-var fallback to `https://openrouter.ai/api/v1/chat/completions` when `OPENROUTER_API_KEY` is manually provided (inactive in default packaged installs).
7. **Pairing directory TTL:** Desktop creates pairing codes with a 5-minute (`300s`) TTL (`generatePairingCode(300)`), while the Cloudflare relay caps `/pair/register` entries at a hard 10-minute max TTL.
8. **Missing contact metadata & `security.txt`:** No `privacy@`/`security@` email address, legal entity postal address, PGP key, or `apps/web/public/.well-known/security.txt` exists in the repo yet. Confirm those details before publishing GDPR Art. 13 / RFC 9116 artifacts live.
