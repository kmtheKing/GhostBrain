import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../../..');
const electronExe = path.join(repoRoot, 'apps/desktop/dist/win-unpacked/GhostBrain.exe');
const screenshotsDir = path.join(__dirname, 'screenshots/day4a');
fs.mkdirSync(screenshotsDir, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function parseRgb(colorStr) {
  const m = String(colorStr || '').match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\s*\)/i);
  if (!m) return { r: 0, g: 0, b: 0, a: 0 };
  return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
}

class CDP {
  async connect(url) {
    this.ws = new WebSocket(url);
    this.pending = new Map();
    this.id = 0;
    this.consoleErrors = [];
    this.exceptions = [];
    this.ws.onmessage = (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id) {
        const p = this.pending.get(msg.id);
        if (p) {
          this.pending.delete(msg.id);
          msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
        }
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.exceptions.push(msg.params?.exceptionDetails?.text || 'exception');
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
      }, 20000);
      this.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer);
          resolve(v);
        },
        reject: (e) => {
          clearTimeout(timer);
          reject(e);
        }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) {
      const detail = res.exceptionDetails.exception?.description || res.exceptionDetails.text;
      throw new Error(`Eval failed: ${detail}`);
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

async function waitForCondition(fn, timeoutMs = 20000, label = 'condition') {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const v = await fn();
    if (v) return v;
    await wait(150);
  }
  throw new Error(`Timed out waiting for: ${label}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAIL: ${msg}`);
}

const results = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name} | ${detail}`);
}

async function main() {
  if (!fs.existsSync(electronExe)) {
    throw new Error(`Built Electron binary missing: ${electronExe}`);
  }

  const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-day4a-qa-'));
  const portFile = path.join(tempDataDir, 'DevToolsActivePort');
  const debugPort = 9233 + Math.floor(Math.random() * 500);
  const childEnv = {
    ...process.env,
    GHOSTBRAIN_DATA_DIR: tempDataDir,
    GHOSTBRAIN_MODELS_DIR: path.join(tempDataDir, 'models'),
    GHOSTBRAIN_FORCE_CPU: '1'
  };
  delete childEnv.ELECTRON_RUN_AS_NODE;

  const child = spawn(
    electronExe,
    [
      `--user-data-dir=${tempDataDir}`,
      `--remote-debugging-port=${debugPort}`,
      '--no-sandbox'
    ],
    {
      env: childEnv,
      stdio: ['ignore', 'pipe', 'pipe']
    }
  );

  let stdoutBuf = '';
  let stderrBuf = '';
  child.stdout?.on('data', (d) => { stdoutBuf += d.toString(); });
  child.stderr?.on('data', (d) => { stderrBuf += d.toString(); });

  const cdp = new CDP();
  try {
    // Wait for explicit debugPort /json/list (or fallback DevToolsActivePort/stderr)
    const port = await waitForCondition(async () => {
      try {
        const resp = await fetch(`http://127.0.0.1:${debugPort}/json/list`, { signal: AbortSignal.timeout(1000) });
        if (resp.ok) return debugPort;
      } catch {}
      if (fs.existsSync(portFile)) {
        const line = fs.readFileSync(portFile, 'utf-8').split(/\r?\n/)[0]?.trim();
        if (line && /^\d+$/.test(line)) return Number(line);
      }
      const m = (stderrBuf + '\n' + stdoutBuf).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//i);
      return m ? Number(m[1]) : null;
    }, 25000, 'Electron CDP endpoint');

    // Wait for renderer page target
    const pageTarget = await waitForCondition(async () => {
      try {
        const resp = await fetch(`http://127.0.0.1:${port}/json/list`);
        const list = await resp.json();
        return list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      } catch {
        return null;
      }
    }, 20000, 'renderer page target');

    await cdp.connect(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 820, deviceScaleFactor: 1, mobile: false });

    // (a) Standalone Onboarding Gate
    await waitForCondition(
      () => cdp.eval(`Boolean(document.querySelector('[data-purpose="standalone-onboarding"]'))`),
      20000,
      'standalone onboarding mount'
    );
    await wait(350);

    const obCheck = await cdp.eval(`(() => {
      const ob = document.querySelector('[data-purpose="standalone-onboarding"]');
      const sidebar = document.querySelector('.gb-sidebar');
      const chat = document.querySelector('[data-purpose="main-chat-viewport"]');
      const getStarted = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Get started');
      const bg = getStarted ? getComputedStyle(getStarted).backgroundColor : 'none';
      return { hasOb: Boolean(ob), hasSidebar: Boolean(sidebar), hasChat: Boolean(chat), getStartedBg: bg };
    })()`);

    assert(obCheck.hasOb, 'Standalone onboarding missing');
    assert(!obCheck.hasSidebar && !obCheck.hasChat, 'Workspace mounted behind onboarding!');
    const gsRgb = parseRgb(obCheck.getStartedBg);
    assert(gsRgb.a > 0.5, `Get started button background transparent: ${obCheck.getStartedBg}`);
    const s1 = await cdp.screenshot('01-onboarding-standalone.png');
    record('Onboarding Gate (standalone + styled Get started)', true, `sidebar=0, chat=0, bg=${obCheck.getStartedBg}, shot=${path.basename(s1)}`);

    // Walk through Onboarding to final step ("Your workspace") and click Open GhostBrain
    for (const labels of [['Get started'], ['Continue'], ['Continue'], ['Skip for now', 'Continue']]) {
      await waitForCondition(async () => {
        return cdp.eval(`(() => {
          const targets = ${JSON.stringify(labels)};
          const btn = [...document.querySelectorAll('button')].find(b => targets.includes(b.textContent.trim()) && !b.disabled);
          if (btn) { btn.click(); return true; }
          return false;
        })()`);
      }, 15000, `button ${labels.join(' | ')}`);
      await wait(250);
    }

    await waitForCondition(
      () => cdp.eval(`Boolean(document.querySelector('[data-purpose="open-ghostbrain-btn"]:not([disabled])'))`),
      15000,
      'Open GhostBrain button enabled'
    );
    const openBtnInfo = await cdp.eval(`(() => {
      const b = document.querySelector('[data-purpose="open-ghostbrain-btn"]');
      const cs = getComputedStyle(b);
      return { text: b.textContent.trim(), bg: cs.backgroundColor, color: cs.color, h: b.getBoundingClientRect().height };
    })()`);
    const openRgb = parseRgb(openBtnInfo.bg);
    assert(openRgb.a > 0.5 && openBtnInfo.h >= 36, `Open GhostBrain not styled: ${JSON.stringify(openBtnInfo)}`);
    const s2 = await cdp.screenshot('02-onboarding-ready.png');

    await cdp.eval(`document.querySelector('[data-purpose="open-ghostbrain-btn"]').click()`);
    await waitForCondition(
      () => cdp.eval(`!document.querySelector('[data-purpose="standalone-onboarding"]') && Boolean(document.querySelector('.gb-sidebar'))`),
      10000,
      'workspace revealed after Open GhostBrain'
    );
    await wait(300);
    record('Open GhostBrain Button & Unmount', true, `bg=${openBtnInfo.bg}, h=${Math.round(openBtnInfo.h)}px, shot=${path.basename(s2)}`);

    // (b) Absence of "Workspace opened." top pill & Closeable Office & Document Addons
    const hasTopPill = await cdp.eval(`document.body.innerText.includes('Workspace opened.')`);
    assert(!hasTopPill, 'Persistent "Workspace opened." pill still present!');

    await cdp.eval(`document.querySelector('[aria-controls="context-panel"]').click()`);
    await waitForCondition(
      () => cdp.eval(`Boolean(document.querySelector('#context-panel') && document.querySelector('[data-purpose="close-addons-btn"]'))`),
      10000,
      'Office & Document Addons panel open'
    );
    await wait(250);
    const backBtnInfo = await cdp.eval(`(() => {
      const b = document.querySelector('[data-purpose="close-addons-btn"]');
      const cs = getComputedStyle(b);
      const r = b.getBoundingClientRect();
      return { text: b.textContent.trim(), bg: cs.backgroundColor, w: r.width, h: r.height };
    })()`);
    const backRgb = parseRgb(backBtnInfo.bg);
    assert(backRgb.a > 0.5 && backBtnInfo.w > 40, `Addons Back button not styled: ${JSON.stringify(backBtnInfo)}`);
    const s3 = await cdp.screenshot('03-addons-open.png');

    await cdp.eval(`document.querySelector('[data-purpose="close-addons-btn"]').click()`);
    await waitForCondition(() => cdp.eval(`!document.querySelector('#context-panel')`), 8000, 'Addons panel closed');
    await wait(200);
    const s4 = await cdp.screenshot('04-addons-closed.png');
    record('Top Pill Removed & Closeable Addons Drawer', true, `pill=false, backBg=${backBtnInfo.bg}, shots=${path.basename(s3)},${path.basename(s4)}`);

    // (c) Centered Pair a device Modal + Scannable /remote QR Code
    await cdp.eval(`document.querySelector('button[data-destination="devices"]').click()`);
    await waitForCondition(
      () => cdp.eval(`Boolean(document.querySelector('[data-purpose="open-pair-modal-btn"]'))`),
      10000,
      'Connected Devices screen'
    );
    await cdp.eval(`document.querySelector('[data-purpose="open-pair-modal-btn"]').click()`);
    await waitForCondition(
      () => cdp.eval(`Boolean(document.querySelector('[data-purpose="pair-device-modal"] .gb-qr-card svg'))`),
      15000,
      'Pair a device QR SVG rendered'
    );
    await wait(250);

    const pairCheck = await cdp.eval(`(() => {
      const modal = document.querySelector('[data-purpose="pair-device-modal"]');
      const mr = modal.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const cxDiff = Math.abs((mr.left + mr.right) / 2 - vw / 2);
      const cyDiff = Math.abs((mr.top + mr.bottom) / 2 - vh / 2);
      const createBtn = document.querySelector('[data-purpose="create-invitation-btn"]');
      const createBg = getComputedStyle(createBtn).backgroundColor;
      const qrCard = document.querySelector('.gb-qr-card');
      const qrSvg = qrCard.querySelector('svg');
      const sr = qrSvg.getBoundingClientRect();
      const qrPayload = qrCard.getAttribute('data-qr-payload') || '';
      return { cxDiff, cyDiff, createBg, qrW: sr.width, qrH: sr.height, qrPayload };
    })()`);

    assert(pairCheck.cxDiff <= 40 && pairCheck.cyDiff <= 40, `Modal not centered: dx=${pairCheck.cxDiff}, dy=${pairCheck.cyDiff}`);
    const createRgb = parseRgb(pairCheck.createBg);
    assert(createRgb.a > 0.5, `Create invitation button unstyled: ${pairCheck.createBg}`);
    assert(pairCheck.qrW >= 160 && pairCheck.qrH >= 160, `QR SVG too small: ${pairCheck.qrW}x${pairCheck.qrH}`);
    assert(
      pairCheck.qrPayload.startsWith('https://ghostbrain.kamalmoayed.workers.dev/remote#code=GB-'),
      `Invalid QR payload: ${pairCheck.qrPayload}`
    );
    const s5 = await cdp.screenshot('05-pair-device-modal.png');
    await cdp.eval(`document.querySelector('[data-purpose="close-pair-modal-btn"]').click()`);
    await wait(200);
    record(
      'Centered Pair-a-device Modal + QR',
      true,
      `dx=${pairCheck.cxDiff.toFixed(1)}px, dy=${pairCheck.cyDiff.toFixed(1)}px, qr=${Math.round(pairCheck.qrW)}x${Math.round(pairCheck.qrH)}, shot=${path.basename(s5)}`
    );

    // (d) ModelSetupPanel Download Progress Bar & Red Pause Button
    await cdp.eval(`document.querySelector('[data-purpose="settings-trigger"]').click()`);
    await waitForCondition(
      () => cdp.eval(`Boolean(document.querySelector('.gb-settings[open]'))`),
      10000,
      'Settings modal open'
    );
    await waitForCondition(
      () => cdp.eval(`(() => {
        const btn = [...document.querySelectorAll('.gb-settings-nav button')].find(b => b.textContent.includes('AI & Performance'));
        if (btn) { btn.click(); return true; }
        return false;
      })()`),
      10000,
      'AI & Performance tab button'
    );
    await waitForCondition(
      () => cdp.eval(`Boolean(document.querySelector('[data-purpose="download-mid-btn"]'))`),
      15000,
      'Download Mid button'
    );
    await cdp.eval(`document.querySelector('[data-purpose="download-mid-btn"]').click()`);

    await waitForCondition(
      () => cdp.eval(`(() => {
        const bar = document.querySelector('[data-purpose="model-download-progress"]');
        const pauseBtn = document.querySelector('[data-purpose="pause-download-btn"]');
        const meta = document.querySelector('.gb-download-meta');
        return Boolean(bar && pauseBtn && meta && /MB\\s*\\//.test(meta.textContent || ''));
      })()`),
      30000,
      'live HF download progress & Pause button'
    );
    await wait(600);

    const dlCheck = await cdp.eval(`(() => {
      const card = document.querySelector('[data-purpose="download-progress-card"]').getBoundingClientRect();
      const name = document.querySelector('[data-purpose="download-model-name"]').getBoundingClientRect();
      const bar = document.querySelector('[data-purpose="model-download-progress"]').getBoundingClientRect();
      const pauseBtn = document.querySelector('[data-purpose="pause-download-btn"]');
      const pauseBg = getComputedStyle(pauseBtn).backgroundColor;
      const meta = document.querySelector('.gb-download-meta')?.textContent?.trim() || '';
      const pct = document.querySelector('[data-purpose="download-model-pct"]')?.textContent?.trim() || '';
      return {
        cardBottom: card.bottom,
        nameBottom: name.bottom,
        barTop: bar.top,
        barBottom: bar.bottom,
        barH: bar.height,
        barW: bar.width,
        pauseBg,
        meta,
        pct
      };
    })()`);

    assert(dlCheck.barH >= 10 && dlCheck.barW >= 200, `Progress bar clipped: ${dlCheck.barW}x${dlCheck.barH}`);
    assert(dlCheck.nameBottom <= dlCheck.barTop + 1, `Filename overlaps bar: ${dlCheck.nameBottom} > ${dlCheck.barTop}`);
    assert(dlCheck.barBottom <= dlCheck.cardBottom, `Bar clipped outside card`);
    const pRgb = parseRgb(dlCheck.pauseBg);
    assert(pRgb.r >= 180 && pRgb.g <= 80 && pRgb.b <= 90 && pRgb.a > 0.8, `Pause button not red: ${dlCheck.pauseBg}`);
    const s6 = await cdp.screenshot('06-download-progress-bar.png');

    // Click Pause download and assert Resume download renders styled
    await cdp.eval(`document.querySelector('[data-purpose="pause-download-btn"]').click()`);
    await waitForCondition(
      () => cdp.eval(`Boolean(document.querySelector('[data-purpose="resume-download-btn"]'))`),
      15000,
      'Resume download button after pause'
    );
    await wait(250);
    const resumeBg = await cdp.eval(`getComputedStyle(document.querySelector('[data-purpose="resume-download-btn"]')).backgroundColor`);
    const rRgb = parseRgb(resumeBg);
    assert(rRgb.a > 0.5, `Resume download button unstyled: ${resumeBg}`);
    const s7 = await cdp.screenshot('07-download-paused.png');
    record(
      'Download Progress Bar + Red Pause + Resume',
      true,
      `bar=${Math.round(dlCheck.barW)}x${Math.round(dlCheck.barH)}px, pct=${dlCheck.pct}, pauseBg=${dlCheck.pauseBg}, meta="${dlCheck.meta}", shots=${path.basename(s6)},${path.basename(s7)}`
    );

    assert(cdp.exceptions.length === 0, `Uncaught exceptions: ${cdp.exceptions.join('; ')}`);
    console.log('\nDAY 4A LIVE ELECTRON QA: ALL CHECKS PASSED (0 uncaught exceptions)');
  } finally {
    try { cdp.ws?.close(); } catch {}
    try { child.kill(); } catch {}
    await wait(800);
    try { fs.rmSync(tempDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error('DAY 4A LIVE ELECTRON QA FAILED:', err.message);
  process.exit(1);
});
