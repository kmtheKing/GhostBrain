import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

// Target directory for inspection screenshots inside artifact directory
const artifactDir = 'C:\\Users\\kamal\\.gemini\\antigravity\\brain\\e493cd35-5406-4b5c-b8a6-8457a8cbb2dc';
const screenshotsDir = path.join(artifactDir, 'screenshots');
fs.mkdirSync(screenshotsDir, { recursive: true });

const BASE_URL = 'https://ghostbrain.kamalmoayed.workers.dev';
const CHROME_PATH = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class CDPClient {
  async connect(url) {
    this.ws = new WebSocket(url);
    this.pending = new Map();
    this.id = 0;
    this.listeners = [];

    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const handler = this.pending.get(msg.id);
        if (handler) {
          this.pending.delete(msg.id);
          if (msg.error) handler.reject(new Error(msg.error.message));
          else handler.resolve(msg.result);
        }
      } else {
        for (const listener of this.listeners) {
          listener(msg);
        }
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
        reject(new Error(`CDP command timed out: ${method}`));
      }, 30000);

      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Evaluation failed: ${res.exceptionDetails.text}`);
    }
    return res.result.value;
  }

  async captureScreenshot(filePath, fullPage = true) {
    if (fullPage) {
      const metrics = await this.send('Page.getLayoutMetrics');
      const width = Math.ceil(metrics.contentSize.width);
      const height = Math.ceil(metrics.contentSize.height);

      await this.send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
    }

    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
  }
}

async function runBrowserViewingAgent() {
  console.log('===============================================================');
  console.log('🤖 BROWSER VIEWING AGENT: LIVE VISUAL & FUNCTIONAL INSPECTION');
  console.log(`🌐 Target: ${BASE_URL}`);
  console.log(`📸 Screenshot Directory: ${screenshotsDir}`);
  console.log('===============================================================\n');

  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-browser-qa-'));
  const chromeProcess = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--no-first-run',
      '--disable-sync',
      '--disable-extensions',
      '--disable-background-networking',
      '--remote-debugging-port=0',
      `--user-data-dir=${profileDir}`,
      'about:blank',
    ],
    { windowsHide: true, stdio: 'ignore' }
  );

  const consoleErrors = [];
  const failedRequests = [];
  const results = {
    checks: [],
    screenshots: [],
  };

  try {
    // Wait for DevToolsActivePort
    let port = null;
    for (let i = 0; i < 40; i++) {
      const portFile = path.join(profileDir, 'DevToolsActivePort');
      if (fs.existsSync(portFile)) {
        port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim();
        break;
      }
      await wait(100);
    }
    if (!port) throw new Error('Could not read DevToolsActivePort from Chrome');

    const newTabRes = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, {
      method: 'PUT',
    });
    const tabData = await newTabRes.json();

    const cdp = new CDPClient();
    await cdp.connect(tabData.webSocketDebuggerUrl);

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');

    cdp.listeners.push((msg) => {
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        const text = msg.params.args.map((a) => a.value || a.description).join(' ');
        consoleErrors.push(text);
      }
      if (
        msg.method === 'Network.responseReceived' &&
        msg.params.response.status >= 400 &&
        !msg.params.response.url.includes('favicon.ico')
      ) {
        failedRequests.push({
          url: msg.params.response.url,
          status: msg.params.response.status,
        });
      }
    });

    // Set Desktop Viewport
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // 1. INSPECT HOMEPAGE (Desktop)
    console.log('🔍 Step 1: Inspecting Homepage (Desktop 1440x900)...');
    await cdp.send('Page.navigate', { url: `${BASE_URL}/` });
    await wait(2000);

    const homeTitle = await cdp.evaluate('document.title');
    console.log(`   ✓ Page Title: "${homeTitle}"`);

    const hasCenteredHero = await cdp.evaluate(`
      Boolean(document.querySelector('h1')?.textContent.includes('Privacy-First AI That Lives On Your Machine'))
    `);
    results.checks.push({ name: 'Centered Hero Heading Present', pass: hasCenteredHero });
    console.log(`   ✓ Centered Hero Heading: ${hasCenteredHero ? 'PASS' : 'FAIL'}`);

    const homeScreenshotPath = path.join(screenshotsDir, 'home-desktop.png');
    await cdp.captureScreenshot(homeScreenshotPath);
    results.screenshots.push('home-desktop.png');
    console.log(`   📸 Saved screenshot: ${homeScreenshotPath}`);

    // 2. EXERCISE THE 4-VIEW DESKTOP SIMULATOR
    console.log('\n🔍 Step 2: Exercising 4-View Desktop Simulator...');
    // Tab 1: Chat & Search - click query 2
    await cdp.evaluate(`
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Q4 IT budget'));
      if (btn) btn.click();
    `);
    await wait(600);
    const chatAnswerVerified = await cdp.evaluate(`
      document.body.innerText.includes('$45,000') && document.body.innerText.includes('Q4_Budget_Plan.xlsx')
    `);
    results.checks.push({ name: 'Simulator Chat & Cited Answer', pass: chatAnswerVerified });
    console.log(`   ✓ Query 2 Answer & Citation: ${chatAnswerVerified ? 'PASS' : 'FAIL'}`);

    // Tab 2: Document Vault
    await cdp.evaluate(`
      const docTab = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Document Vault'));
      if (docTab) docTab.click();
    `);
    await wait(600);
    const docVaultVerified = await cdp.evaluate(`
      document.body.innerText.includes('Client_Agreement.docx') && document.body.innerText.includes('Q4_Budget_Plan.xlsx')
    `);
    results.checks.push({ name: 'Simulator Document Vault View', pass: docVaultVerified });
    console.log(`   ✓ Document Vault File Tree: ${docVaultVerified ? 'PASS' : 'FAIL'}`);

    // Tab 3: AI Engine & RAM
    await cdp.evaluate(`
      const engTab = [...document.querySelectorAll('button')].find(b => b.textContent.includes('AI Engine & RAM'));
      if (engTab) engTab.click();
    `);
    await wait(600);
    const engineVerified = await cdp.evaluate(`
      document.body.innerText.includes('Compact Local Engine') && document.body.innerText.includes('Balanced Reasoning Engine')
    `);
    results.checks.push({ name: 'Simulator AI Engine Profiles', pass: engineVerified });
    console.log(`   ✓ Friendly Engine Profiles View: ${engineVerified ? 'PASS' : 'FAIL'}`);

    // Tab 4: Air-Gap License
    await cdp.evaluate(`
      const licTab = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Air-Gap License'));
      if (licTab) licTab.click();
    `);
    await wait(600);
    const licenseVerified = await cdp.evaluate(`
      document.body.innerText.includes('FREE STARTER') && document.body.innerText.includes('Simulate License Key')
    `);
    results.checks.push({ name: 'Simulator License View', pass: licenseVerified });
    console.log(`   ✓ Air-Gap License View: ${licenseVerified ? 'PASS' : 'FAIL'}`);

    const simScreenshotPath = path.join(screenshotsDir, 'simulator-active.png');
    await cdp.captureScreenshot(simScreenshotPath, false);
    results.screenshots.push('simulator-active.png');
    console.log(`   📸 Saved simulator active state screenshot: ${simScreenshotPath}`);

    // 3. INSPECT DEDICATED /hardware PAGE
    console.log('\n🔍 Step 3: Inspecting /hardware Page...');
    await cdp.send('Page.navigate', { url: `${BASE_URL}/hardware` });
    await wait(1800);
    const hwTitle = await cdp.evaluate('document.title');
    const hasHwCalculator = await cdp.evaluate(`
      document.body.innerText.includes('Auto-Tuned to Your Machine') && document.body.innerText.includes('2,048 MB OS Reserve Guaranteed')
    `);
    results.checks.push({ name: 'Hardware Calculator Page', pass: hasHwCalculator });
    console.log(`   ✓ /hardware Page Rendered: ${hasHwCalculator ? 'PASS' : 'FAIL'} ("${hwTitle}")`);
    const hwScreenshotPath = path.join(screenshotsDir, 'hardware-page.png');
    await cdp.captureScreenshot(hwScreenshotPath);
    results.screenshots.push('hardware-page.png');
    console.log(`   📸 Saved screenshot: ${hwScreenshotPath}`);

    // 4. INSPECT DEDICATED /security PAGE
    console.log('\n🔍 Step 4: Inspecting /security Page...');
    await cdp.send('Page.navigate', { url: `${BASE_URL}/security` });
    await wait(1800);
    const hasSecContent = await cdp.evaluate(`
      document.body.innerText.includes('Strict Path Authorization') && document.body.innerText.includes('Zero Outbound Sockets')
    `);
    results.checks.push({ name: 'Security Architecture Page', pass: hasSecContent });
    console.log(`   ✓ /security Page Rendered: ${hasSecContent ? 'PASS' : 'FAIL'}`);
    const secScreenshotPath = path.join(screenshotsDir, 'security-page.png');
    await cdp.captureScreenshot(secScreenshotPath);
    results.screenshots.push('security-page.png');
    console.log(`   📸 Saved screenshot: ${secScreenshotPath}`);

    // 5. INSPECT DEDICATED /pricing PAGE
    console.log('\n🔍 Step 5: Inspecting /pricing Page...');
    await cdp.send('Page.navigate', { url: `${BASE_URL}/pricing` });
    await wait(1800);
    const hasPricingContent = await cdp.evaluate(`
      document.body.innerText.includes('Free Starter') && document.body.innerText.includes('$49') && document.body.innerText.includes('How 100% Offline Activation Works')
    `);
    results.checks.push({ name: 'Pricing & Licensing Page', pass: hasPricingContent });
    console.log(`   ✓ /pricing Page Rendered: ${hasPricingContent ? 'PASS' : 'FAIL'}`);
    const pricingScreenshotPath = path.join(screenshotsDir, 'pricing-page.png');
    await cdp.captureScreenshot(pricingScreenshotPath);
    results.screenshots.push('pricing-page.png');
    console.log(`   📸 Saved screenshot: ${pricingScreenshotPath}`);

    // 6. INSPECT MOBILE VIEWPORT (390x844)
    console.log('\n🔍 Step 6: Inspecting Mobile Layout (390x844 iPhone Viewport)...');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await cdp.send('Page.navigate', { url: `${BASE_URL}/` });
    await wait(2000);
    const mobileNoOverflow = await cdp.evaluate(`
      document.documentElement.scrollWidth <= window.innerWidth + 2
    `);
    results.checks.push({ name: 'Mobile Layout Zero Horizontal Overflow', pass: mobileNoOverflow });
    console.log(`   ✓ Mobile Layout Zero Overflow: ${mobileNoOverflow ? 'PASS' : 'FAIL'}`);
    const mobileScreenshotPath = path.join(screenshotsDir, 'home-mobile.png');
    await cdp.captureScreenshot(mobileScreenshotPath, false);
    results.screenshots.push('home-mobile.png');
    console.log(`   📸 Saved screenshot: ${mobileScreenshotPath}`);

    // SUMMARY REPORT
    console.log('\n===============================================================');
    console.log('📊 BROWSER VIEWING AGENT SUMMARY REPORT:');
    console.log(`Total Checks: ${results.checks.length}`);
    console.log(`Passed: ${results.checks.filter((c) => c.pass).length}/${results.checks.length}`);
    console.log(`Console Errors: ${consoleErrors.length}`);
    console.log(`Failed HTTP Requests: ${failedRequests.length}`);
    console.log(`Screenshots Generated: ${results.screenshots.join(', ')}`);
    console.log('===============================================================\n');

    const allPassed =
      results.checks.every((c) => c.pass) &&
      consoleErrors.length === 0 &&
      failedRequests.length === 0;

    if (!allPassed) {
      if (consoleErrors.length > 0) console.error('Console Errors Detected:', consoleErrors);
      if (failedRequests.length > 0) console.error('Failed Requests Detected:', failedRequests);
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Browser Viewing Agent encountered an error:', err);
    process.exitCode = 1;
  } finally {
    try {
      chromeProcess.kill();
    } catch {}
    try {
      fs.rmSync(profileDir, { recursive: true, force: true });
    } catch {}
  }
}

runBrowserViewingAgent();
