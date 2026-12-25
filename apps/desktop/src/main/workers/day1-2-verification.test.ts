import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  MODEL_CATALOG,
  downloadModel,
  cancelDownload,
  fetchFollowingRedirects,
  hasValidGgufHeader
} from './model-installer.js';
import { profileHardware } from './hardware-profiler.js';
import {
  AppOperationalError,
  USER_ERROR_DICTIONARY,
  isIpcResult,
  toUserSafeError,
  type ErrorCode,
  type IpcResult
} from '../errors.js';
import { writeLogEntry } from '../logger.js';

function createSyntheticGguf(totalBytes: number): Buffer {
  const buf = Buffer.alloc(totalBytes, 0x42);
  buf.write('GGUF', 0, 'ascii');
  buf.writeUInt32LE(3, 4);
  return buf;
}

describe('Day 1 & Day 2 Verification Suite', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gb-day1-2-verify-'));
  });

  afterEach(() => {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  });

  it('(a) all 3 Hugging Face Qwen3.5 URLs resolve via redirects with HTTP 200/206, Content-Length/Range, and GGUF magic header', async () => {
    const models = Object.values(MODEL_CATALOG);
    expect(models.length).toBe(3);

    for (const model of models) {
      const { response, finalUrl } = await fetchFollowingRedirects(model.downloadUrl!, {
        headers: { Range: 'bytes=0-63' }
      });
      expect([200, 206]).toContain(response.status);
      expect(finalUrl.startsWith('https://')).toBe(true);

      const contentRange = response.headers.get('content-range');
      const contentLength = response.headers.get('content-length');
      let remoteTotalBytes = 0;
      if (contentRange) {
        const match = contentRange.match(/\/(\d+)$/);
        if (match) remoteTotalBytes = parseInt(match[1], 10);
      } else if (contentLength) {
        remoteTotalBytes = parseInt(contentLength, 10);
      }
      expect(remoteTotalBytes).toBeGreaterThan(1_000_000_000);

      const bytes = Buffer.from(await response.arrayBuffer());
      expect(bytes.subarray(0, 4).toString('ascii')).toBe('GGUF');
      const version = bytes.readUInt32LE(4);
      expect([2, 3]).toContain(version);
    }
  }, 30000);

  it('(b) partial download resumes cleanly via HTTP Range, reports speed/ETA, validates GGUF header, and rejects corrupt files', async () => {
    const payload = createSyntheticGguf(128 * 1024); // 128 KB synthetic valid GGUF v3
    let rangeHeaderSeen: string | undefined;

    const server = http.createServer((req, res) => {
      if (req.url === '/redirect-model') {
        res.writeHead(302, { Location: '/model.gguf' });
        res.end();
        return;
      }
      if (req.url === '/corrupt.gguf') {
        const bad = Buffer.alloc(64 * 1024, 0x00);
        res.writeHead(200, { 'Content-Length': String(bad.length) });
        res.end(bad);
        return;
      }
      if (req.url === '/slow-model.gguf') {
        res.writeHead(200, { 'Content-Length': String(payload.length) });
        res.write(payload.subarray(0, 16 * 1024));
        const timer = setTimeout(() => {
          res.end(payload.subarray(16 * 1024));
        }, 5000);
        req.on('close', () => clearTimeout(timer));
        return;
      }
      if (req.url === '/model.gguf') {
        const range = req.headers.range;
        if (range) {
          rangeHeaderSeen = range;
          const m = /bytes=(\d+)-/.exec(range);
          const start = m ? parseInt(m[1], 10) : 0;
          const slice = payload.subarray(start);
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${payload.length - 1}/${payload.length}`,
            'Content-Length': String(slice.length)
          });
          setTimeout(() => res.end(slice), 250);
          return;
        }
        res.writeHead(200, { 'Content-Length': String(payload.length) });
        res.end(payload);
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const modelName = 'Qwen3.5-2B-Q4_K_M.gguf';
      const partPath = path.join(tempDir, `${modelName}.part`);

      // Exercise cancelDownload mid-stream on slow endpoint and verify .part remains unlocked on Windows
      const slowPromise = downloadModel(
        modelName,
        (p) => {
          if ((p.bytesDownloaded ?? 0) >= 16 * 1024) {
            cancelDownload(modelName);
          }
        },
        {
          modelsDir: tempDir,
          urlOverride: `${baseUrl}/slow-model.gguf`,
          expectedSizeBytes: payload.length,
          minValidBytes: 64 * 1024,
          diskHeadroomBytes: 0
        }
      );
      setTimeout(() => cancelDownload(modelName), 120);
      const canceledRes = await slowPromise;
      expect(canceledRes.success).toBe(false);
      expect(canceledRes.canceled).toBe(true);
      expect(fs.existsSync(partPath)).toBe(true);
      const pausedSize = fs.statSync(partPath).size;
      expect(pausedSize).toBeGreaterThan(0);
      // Confirm file handle is unlocked (can open read+write on Windows)
      const checkFd = fs.openSync(partPath, 'r+');
      fs.closeSync(checkFd);

      // Seed exact 32 KB partial state and resume via redirect + HTTP Range
      fs.writeFileSync(partPath, payload.subarray(0, 32 * 1024));

      const progressEvents: any[] = [];
      const res = await downloadModel(
        modelName,
        (p) => progressEvents.push(p),
        {
          modelsDir: tempDir,
          urlOverride: `${baseUrl}/redirect-model`,
          expectedSizeBytes: payload.length,
          minValidBytes: 64 * 1024,
          diskHeadroomBytes: 0
        }
      );

      expect(res.success).toBe(true);
      expect(rangeHeaderSeen).toBe(`bytes=${32 * 1024}-`);
      expect(fs.existsSync(partPath)).toBe(false);
      expect(res.path && hasValidGgufHeader(res.path)).toBe(true);
      expect(fs.readFileSync(res.path!).equals(payload)).toBe(true);

      // Verify progress telemetry contract
      expect(progressEvents.length).toBeGreaterThanOrEqual(2);
      for (const evt of progressEvents) {
        expect(typeof evt.bytesDownloaded).toBe('number');
        expect(typeof evt.totalBytes).toBe('number');
        expect(typeof evt.percent).toBe('number');
        expect(typeof evt.speedBps).toBe('number');
        expect('etaSeconds' in evt).toBe(true);
      }

      // Corrupt payload must fail with MODEL_DOWNLOAD_CORRUPT and delete .part
      fs.unlinkSync(res.path!);
      await expect(
        downloadModel(modelName, undefined, {
          modelsDir: tempDir,
          urlOverride: `${baseUrl}/corrupt.gguf`,
          expectedSizeBytes: 64 * 1024,
          minValidBytes: 32 * 1024,
          diskHeadroomBytes: 0
        })
      ).rejects.toMatchObject({ code: 'MODEL_DOWNLOAD_CORRUPT' });
      expect(fs.existsSync(partPath)).toBe(false);
    } finally {
      server.close();
    }
  });

  it('(c) maps all failure categories to calm user-safe envelopes with zero stack traces or paths and rotates JSONL logs', () => {
    const cases: Array<[unknown, string, ErrorCode]> = [
      [new Error('fetch failed: ENOTFOUND huggingface.co'), 'download model', 'MODEL_DOWNLOAD_NETWORK'],
      [new Error('ENOSPC: no space left on device C:\\Users\\test\\models'), 'download model', 'MODEL_DOWNLOAD_DISK_SPACE'],
      [new Error('Downloaded file has no GGUF header'), 'download model', 'MODEL_DOWNLOAD_CORRUPT'],
      [new Error('Insufficient RAM headroom: 1200 MB free < 2048 MB'), 'model', 'MODEL_OUT_OF_MEMORY'],
      [new Error('EACCES: permission denied C:\\Secret\\file.docx'), 'files', 'FILE_ACCESS_DENIED'],
      [new Error('Target peer is offline on WebSocket relay'), 'relay', 'REMOTE_RELAY_OFFLINE'],
      [new Error('Pairing code expired or already used'), 'relay', 'REMOTE_PAIRING_EXPIRED'],
      [new Error('Free Starter tier is limited to 1 watched folder'), 'files', 'LICENSE_INVALID'],
      [new AppOperationalError('UNKNOWN_ERROR', 'boom at Object.<anonymous> (D:\\secret.ts:12:4)'), 'system', 'UNKNOWN_ERROR']
    ];

    for (const [err, ctx, expectedCode] of cases) {
      const safe = toUserSafeError(err, ctx);
      const envelope: IpcResult<never> = { ok: false, error: safe };
      expect(isIpcResult(envelope)).toBe(true);
      expect(envelope.ok).toBe(false);
      expect(envelope.error.code).toBe(expectedCode);
      expect(envelope.error.userMessage).toBe(USER_ERROR_DICTIONARY[expectedCode].userMessage);
      expect(envelope.error.userMessage).not.toMatch(/at\s+\S+\s*\(/);
      expect(envelope.error.userMessage).not.toMatch(/[A-Z]:\\/i);
      expect(envelope.error.userMessage).not.toMatch(/ENOSPC|EACCES|ENOTFOUND|stack/i);
      expect(typeof envelope.error.retryable).toBe('boolean');
    }

    // Verify rotating JSONL logger rotates at threshold
    const logPath = path.join(tempDir, 'logs', 'app.log');
    writeLogEntry('error', 'test:first', new Error('First line payload'), { idx: 1 }, logPath, 200);
    writeLogEntry('error', 'test:second', new Error('Second line payload forcing rotation'), { idx: 2 }, logPath, 200);
    expect(fs.existsSync(`${logPath}.1`)).toBe(true);
    expect(fs.existsSync(logPath)).toBe(true);
    const parsed = JSON.parse(fs.readFileSync(logPath, 'utf8').trim());
    expect(parsed.scope).toBe('test:second');
    expect(parsed.level).toBe('error');
  });

  it('(d) enforces 2048 MB OS reserve step-down and Force CPU-Only Mode override', async () => {
    // 16 GB CPU-only laptop under heavy memory pressure (only 3 GB free -> 1 GB usable after 2 GB reserve) steps down to MID
    const pressured = await profileHardware({
      forceGpu: false,
      forceTotalMemBytes: 16 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 3 * 1024 * 1024 * 1024,
      forceCpus: 8
    });
    expect(pressured.recommendedTier).toBe('MID');
    expect(pressured.osHeadroomReserveMB).toBe(2048);
    expect(pressured.usableRamAfterReserveMB).toBe(1024);

    // Force CPU-Only Mode overrides an 8 GB VRAM GPU machine to CPU-only
    const forcedCpu = await profileHardware({
      forceCpuOnly: true,
      forceGpu: true,
      forceVramMB: 8192,
      forceTotalMemBytes: 16 * 1024 * 1024 * 1024,
      forceFreeMemBytes: 10 * 1024 * 1024 * 1024,
      forceCpus: 8
    });
    expect(forcedCpu.isCpuOnly).toBe(true);
    expect(forcedCpu.forceCpuOnly).toBe(true);
    expect(forcedCpu.gpu.hasGpu).toBe(false);
    expect(forcedCpu.recommendedTier).toBe('HIGH');
  });
});
