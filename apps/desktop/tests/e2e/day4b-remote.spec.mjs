import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../../..');
const electronExe = path.join(repoRoot, 'apps/desktop/dist/win-unpacked/GhostBrain.exe');
const webDistDir = path.join(repoRoot, 'apps/web/dist');
const chromeExe = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const screenshotsDir = path.join(__dirname, 'screenshots/day4b');
const RELAY_WSS = 'wss://ghostbrain-relay.kamalmoayed.workers.dev';
fs.mkdirSync(screenshotsDir, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const assert = (cond, msg) => { if (!cond) throw new Error(`ASSERT FAIL: ${msg}`); };

function record(name, pass, detail) {
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name} | ${detail}`);
}

class CDP {
  async connect(url) {
    this.ws = new WebSocket(url);
    this.pending = new Map();
    this.id = 0;
    this.exceptions = [];
    this.consoleErrors = [];
    this.ws.onmessage = (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id) {
        const p = this.pending.get(msg.id);
        if (p) {
          this.pending.delete(msg.id);
          msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
        }
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.exceptions.push(msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'exception');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        this.consoleErrors.push((msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' '));
      }
    };
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
  }

  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, 25000);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) {
      throw new Error(`Eval failed: ${res.exceptionDetails.exception?.description || res.exceptionDetails.text}`);
    }
    return res.result?.value;
  }

  async screenshot(name) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    const outPath = path.join(screenshotsDir, name);
    fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
    return outPath;
  }
}

async function waitFor(fn, timeoutMs = 25000, label = 'condition') {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const v = await fn();
    if (v) return v;
    await wait(200);
  }
  throw new Error(`Timed out waiting for: ${label}`);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2'
};

function startWebServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0].split('#')[0];
      let filePath = path.join(webDistDir, urlPath === '/' ? 'index.html' : urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath)) {
        filePath = path.join(webDistDir, 'remote/index.html');
        if (!fs.existsSync(filePath)) filePath = path.join(webDistDir, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function main() {
  assert(fs.existsSync(electronExe), `Missing Electron exe: ${electronExe}`);
  assert(fs.existsSync(webDistDir), `Missing web dist: ${webDistDir}`);
  assert(fs.existsSync(chromeExe), `Missing Chrome exe: ${chromeExe}`);

  const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-day4b-pc-'));
  const tempChromeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-day4b-chrome-'));
  const sessionId = `day4b-qa-${crypto.randomUUID().slice(0, 8)}`;
  const desktopPort = 9400 + Math.floor(Math.random() * 200);
  const chromePort = 9700 + Math.floor(Math.random() * 200);

  const { server, baseUrl } = await startWebServer();

  const childEnv = {
    ...process.env,
    GHOSTBRAIN_DATA_DIR: tempDataDir,
    GHOSTBRAIN_MODELS_DIR: path.join(tempDataDir, 'models'),
    GHOSTBRAIN_FORCE_CPU: '1',
    RELAY_URL: RELAY_WSS,
    RELAY_SESSION_ID: sessionId
  };
  delete childEnv.ELECTRON_RUN_AS_NODE;

  const desktopProc = spawn(
    electronExe,
    [`--user-data-dir=${tempDataDir}`, `--remote-debugging-port=${desktopPort}`, '--no-sandbox'],
    { env: childEnv, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  const chromeProc = spawn(
    chromeExe,
    [
      '--headless=new',
      '--no-first-run',
      '--disable-sync',
      '--disable-extensions',
      '--disable-background-networking',
      `--user-data-dir=${tempChromeDir}`,
      `--remote-debugging-port=${chromePort}`,
      'about:blank'
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const pc = new CDP();
  const web = new CDP();

  try {
    // Connect to Desktop Electron CDP
    const pcTarget = await waitFor(async () => {
      try {
        const list = await (await fetch(`http://127.0.0.1:${desktopPort}/json/list`)).json();
        return list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      } catch { return null; }
    }, 25000, 'Desktop CDP');
    await pc.connect(pcTarget.webSocketDebuggerUrl);
    await pc.send('Runtime.enable');
    await pc.send('Page.enable');
    await pc.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 820, deviceScaleFactor: 1, mobile: false });

    // Complete Onboarding
    await waitFor(() => pc.eval(`Boolean(document.querySelector('[data-purpose="standalone-onboarding"]'))`), 20000, 'Onboarding');
    for (const labels of [['Get started'], ['Continue'], ['Continue'], ['Skip for now', 'Continue']]) {
      await waitFor(() => pc.eval(`(() => {
        const t = ${JSON.stringify(labels)};
        const b = [...document.querySelectorAll('button')].find(x => t.includes(x.textContent.trim()) && !x.disabled);
        if (b) { b.click(); return true; } return false;
      })()`), 15000, `step ${labels.join('|')}`);
      await wait(250);
    }
    await waitFor(() => pc.eval(`Boolean(document.querySelector('[data-purpose="open-ghostbrain-btn"]:not([disabled])'))`), 15000, 'Open GhostBrain');
    await pc.eval(`document.querySelector('[data-purpose="open-ghostbrain-btn"]').click()`);
    await waitFor(() => pc.eval(`Boolean(document.querySelector('.gb-sidebar'))`), 10000, 'Workspace mounted');
    await wait(500);

    // (a) Open GhostBrain-Quickstart-Guide.md inside ContextPanel -> assert focus toggle & 4 Office Action Chips
    await pc.eval(`document.querySelector('[aria-controls="context-panel"]').click()`);
    await waitFor(() => pc.eval(`Boolean(document.querySelector('.gb-addon-file-item'))`), 15000, 'Quickstart file listed');
    await pc.eval(`document.querySelector('.gb-addon-file-item').click()`);
    await waitFor(() => pc.eval(`document.querySelectorAll('[data-purpose="office-action-chip"]').length === 4`), 10000, '4 Office Action Chips');
    await wait(300);

    const toggleState = await pc.eval(`(() => {
      const thisBtn = document.querySelector('[data-purpose="scope-this-file-btn"]');
      const allBtn = document.querySelector('[data-purpose="scope-all-folders-btn"]');
      const chips = [...document.querySelectorAll('[data-purpose="office-action-chip"]')].map(b => b.textContent.trim());
      return {
        thisLabel: thisBtn?.textContent?.trim() || '',
        thisVariant: thisBtn?.getAttribute('data-variant'),
        allVariant: allBtn?.getAttribute('data-variant'),
        chips
      };
    })()`);
    assert(toggleState.thisVariant === 'primary', `Expected This File active, got ${toggleState.thisVariant}`);
    assert(toggleState.chips.length === 4, `Expected 4 chips, got ${toggleState.chips.length}`);

    // Switch scope to All Folders and back to This File
    await pc.eval(`document.querySelector('[data-purpose="scope-all-folders-btn"]').click()`);
    await wait(120);
    const allActive = await pc.eval(`document.querySelector('[data-purpose="scope-all-folders-btn"]').getAttribute('data-variant')`);
    assert(allActive === 'primary', 'All Folders toggle did not activate');
    await pc.eval(`document.querySelector('[data-purpose="scope-this-file-btn"]').click()`);
    await wait(120);
    const s1 = await pc.screenshot('01-desktop-focus-and-chips.png');
    record('Desktop Focus Toggle & 4 Action Chips', true, `this="${toggleState.thisLabel}", chips=4, shot=${path.basename(s1)}`);

    // (b) Trigger real IPC query via Action Chip ("Draft a client email from this") while file is open
    await waitFor(() => pc.eval(`Boolean(document.querySelector('[aria-label="Ask GhostBrain"]'))`), 5000, 'Composer');
    await pc.eval(`(() => {
      const btn = [...document.querySelectorAll('[data-purpose="office-action-chip"]')].find(b => b.textContent.includes('Draft a client email'));
      if (btn) btn.click();
    })()`);

    await waitFor(() => pc.eval(`(() => {
      const cite = document.querySelector('[data-purpose="citation-pill"]');
      const copyDraft = document.querySelector('[data-purpose="copy-draft-btn"]');
      return Boolean(cite && copyDraft);
    })()`), 35000, 'Assistant response with [S1] and Copy Draft');
    await wait(250);

    const ragMeta = await pc.eval(`(() => {
      const cite = document.querySelector('[data-purpose="citation-pill"]');
      const copyDraft = document.querySelector('[data-purpose="copy-draft-btn"]');
      const last = [...document.querySelectorAll('[data-last-progress]')].pop();
      return {
        citeText: cite?.textContent?.trim() || '',
        copyDraftText: copyDraft?.textContent?.trim() || '',
        trace: last?.getAttribute('data-last-progress') || ''
      };
    })()`);
    const s2 = await pc.screenshot('02-desktop-rag-response.png');

    // Close preview panel, then click [S1] pill and verify ContextPanel re-opens the exact source preview
    await pc.eval(`document.querySelector('[data-purpose="close-addons-btn"]').click()`);
    await waitFor(() => pc.eval(`!document.querySelector('#context-panel')`), 5000, 'Context panel closed');
    await pc.eval(`document.querySelector('[data-purpose="citation-pill"]').click()`);
    await waitFor(() => pc.eval(`Boolean(document.querySelector('#context-panel') && document.querySelector('#context-panel').getAttribute('data-active-file'))`), 10000, '[S1] opens source preview');
    await wait(300);
    const s3 = await pc.screenshot('03-desktop-citation-preview.png');
    record('Desktop Action Chip, Progress, Copy Draft & [S1]', true, `cite="${ragMeta.citeText}", trace="${ragMeta.trace}", copyDraft="${ragMeta.copyDraftText}", shots=${path.basename(s2)},${path.basename(s3)}`);

    // (c) Wait for Desktop Relay connected & get QR pairing link
    await waitFor(() => pc.eval(`document.body.innerText.includes('Relay connected')`), 20000, 'Desktop Relay connected');
    await pc.eval(`document.querySelector('button[data-destination="devices"]').click()`);
    await waitFor(() => pc.eval(`Boolean(document.querySelector('[data-purpose="open-pair-modal-btn"]'))`), 10000, 'Devices view');
    await pc.eval(`document.querySelector('[data-purpose="open-pair-modal-btn"]').click()`);
    const qrPayload = await waitFor(
      () => pc.eval(`document.querySelector('.gb-qr-card')?.getAttribute('data-qr-payload') || null`),
      15000,
      'Desktop QR payload'
    );
    assert(qrPayload.includes('#code=GB-'), `Invalid QR payload: ${qrPayload}`);
    const hashPart = qrPayload.slice(qrPayload.indexOf('#'));

    // (d) Launch real Chrome against freshly built /remote + exact QR hash & real Cloudflare WSS relay
    const webTarget = await waitFor(async () => {
      try {
        const list = await (await fetch(`http://127.0.0.1:${chromePort}/json/list`)).json();
        return list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      } catch { return null; }
    }, 20000, 'Chrome CDP');
    await web.connect(webTarget.webSocketDebuggerUrl);
    await web.send('Runtime.enable');
    await web.send('Page.enable');
    await web.send('Emulation.setDeviceMetricsOverride', { width: 430, height: 900, deviceScaleFactor: 1, mobile: true });

    await web.send('Page.navigate', { url: `${baseUrl}/remote/` });
    await waitFor(() => web.eval(`document.readyState === 'complete'`), 15000, 'Web /remote initial load');
    await web.eval(`localStorage.setItem('ghostbrain_relay_url', ${JSON.stringify(RELAY_WSS)})`);
    await web.send('Page.navigate', { url: `${baseUrl}/remote/${hashPart}` });

    await waitFor(
      () => web.eval(`document.body.innerText.includes('ONLINE') && document.body.innerText.includes('Grounded answers')`),
      30000,
      '/remote E2EE auto-pair ONLINE'
    );
    const scrubbedHash = await web.eval(`window.location.hash`);
    assert(scrubbedHash === '', `URL hash was not scrubbed: ${scrubbedHash}`);
    await wait(300);
    const s4 = await web.screenshot('04-remote-e2ee-connected.png');
    record('/remote QR Auto-Pair E2EE Handshake', true, `relay=wss, hashScrubbed=true, shot=${path.basename(s4)}`);

    // (e) Encrypted query roundtrip over live Cloudflare WSS relay
    await web.eval(`(() => {
      const inp = document.querySelector('#remote-question');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'How do I add a knowledge folder?');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await web.eval(`document.querySelector('#remote-question').closest('form').requestSubmit()`);
    await waitFor(
      () => web.eval(`document.body.innerText.includes('My Knowledge') || document.body.innerText.includes('GhostBrain-Quickstart-Guide')`),
      25000,
      '/remote encrypted query answer'
    );
    await wait(300);
    const s5 = await web.screenshot('05-remote-e2ee-query.png');
    record('/remote E2EE Query Roundtrip', true, `encrypted answer received, shot=${path.basename(s5)}`);

    // (f) "Send Note to PC" Quick-Capture -> verify real timestamped .md saved in watched folder
    await waitFor(() => web.eval(`!document.querySelector('#remote-question')?.disabled`), 25000, '/remote stream finished');
    const noteText = `Day 4B remote E2EE note token ${crypto.randomUUID().slice(0, 8)}`;
    await web.eval(`document.querySelector('[data-purpose="open-note-capture-btn"]').click()`);
    await waitFor(() => web.eval(`Boolean(document.querySelector('[data-purpose="note-capture-input"]'))`), 5000, 'Note form open');
    await web.eval(`(() => {
      const title = document.querySelector('[data-purpose="note-capture-form"] input');
      const body = document.querySelector('[data-purpose="note-capture-input"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(title, 'Remote Capture Check');
      title.dispatchEvent(new Event('input', { bubbles: true }));
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(body, ${JSON.stringify(noteText)});
      body.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await waitFor(() => web.eval(`Boolean(document.querySelector('[data-purpose="send-note-to-pc-btn"]:not([disabled])'))`), 10000, 'Send Note button enabled');
    await web.eval(`document.querySelector('[data-purpose="send-note-to-pc-btn"]').click()`);

    const welcomeDir = path.join(tempDataDir, 'Welcome-Workspace');
    let savedFile = null;
    try {
      savedFile = await waitFor(async () => {
        if (!fs.existsSync(welcomeDir)) return null;
        const files = fs.readdirSync(welcomeDir).filter((f) => f.startsWith('Quick-Note-') && f.endsWith('.md'));
        for (const f of files) {
          const content = fs.readFileSync(path.join(welcomeDir, f), 'utf-8');
          if (content.includes(noteText)) return f;
        }
        return null;
      }, 20000, 'Quick-Note .md written on PC');
    } catch (e) {
      const webText = await web.eval(`document.body.innerText.slice(-600)`).catch(() => '');
      const dirFiles = fs.existsSync(welcomeDir) ? fs.readdirSync(welcomeDir) : [];
      throw new Error(`${e.message} | dir=${JSON.stringify(dirFiles)} | remoteTail=${JSON.stringify(webText)}`);
    }

    await waitFor(() => web.eval(`document.body.innerText.includes(${JSON.stringify(savedFile)})`), 15000, '/remote note confirmation');
    await wait(250);
    const s6 = await web.screenshot('06-remote-note-saved.png');
    record('/remote Send Note to PC (.md saved)', true, `file=${savedFile}, shot=${path.basename(s6)}`);

    // (g) Reconnect resilience check (disconnect -> reconnect -> ONLINE)
    await web.eval(`[...document.querySelectorAll('nav.remote-tabbar-5 button')].find(b => b.textContent.includes('Devices')).click()`);
    await waitFor(() => web.eval(`document.body.innerText.includes('Disconnect Session')`), 5000, 'Disconnect button');
    await web.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Disconnect Session')).click()`);
    await waitFor(() => web.eval(`document.body.innerText.includes('Reconnect to Desktop')`), 8000, 'Disconnected state');
    await web.eval(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Reconnect to Desktop')).click()`);
    await waitFor(() => web.eval(`document.body.innerText.includes('ONLINE')`), 20000, 'Reconnected ONLINE');
    record('/remote Disconnect & Reconnect Resilience', true, 'ONLINE restored cleanly');

    assert(pc.exceptions.length === 0, `Desktop uncaught exceptions: ${pc.exceptions.join('; ')}`);
    assert(web.exceptions.length === 0, `Web uncaught exceptions: ${web.exceptions.join('; ')}`);
    console.log('\nDAY 4B LIVE ELECTRON + BROWSER E2EE QA: ALL CHECKS PASSED (0 uncaught exceptions)');
  } finally {
    try { web.ws?.close(); } catch {}
    try { pc.ws?.close(); } catch {}
    try { chromeProc.kill(); } catch {}
    try { desktopProc.kill(); } catch {}
    try { server.close(); } catch {}
    await wait(800);
    try { fs.rmSync(tempDataDir, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(tempChromeDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error('DAY 4B LIVE QA FAILED:', err.message);
  process.exit(1);
});
