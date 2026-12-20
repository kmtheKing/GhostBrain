import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { encodeQrMatrix, QR_QUIET_ZONE } from './QrCode';

function renderMatrixToRgba(matrix: boolean[][], scale = 4, quietZone = QR_QUIET_ZONE) {
  const modules = matrix.length + quietZone * 2;
  const width = modules * scale;
  const height = modules * scale;
  const data = new Uint8ClampedArray(width * height * 4);
  data.fill(255); // White opaque background

  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (!matrix[r][c]) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = (c + quietZone) * scale + dx;
          const py = (r + quietZone) * scale + dy;
          const idx = (py * width + px) * 4;
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
          data[idx + 3] = 255;
        }
      }
    }
  }

  return { data, width, height };
}

describe('QrCode ISO/IEC 18004 Encoding & Real Decoder Verification', () => {
  it('enforces the mandatory 4-module ISO/IEC 18004 quiet zone', () => {
    expect(QR_QUIET_ZONE).toBe(4);
  });

  it('decodes the exact full GhostBrain pairing URL byte-for-byte with jsQR', () => {
    const pairingUrl =
      'https://ghostbrain.kamalmoayed.workers.dev/remote/#code=GB-4829-KMNP&session=gb_0123456789abcdef0123456789abcdef&fp=ABCDEFGHJKLMNPQRSTUV';
    const matrix = encodeQrMatrix(pairingUrl);
    const { data, width, height } = renderMatrixToRgba(matrix, 4, QR_QUIET_ZONE);
    const decoded = jsQR(data, width, height);

    expect(decoded).not.toBeNull();
    expect(decoded!.data).toBe(pairingUrl);

    // Full QR -> phone camera -> URL hash parameter round-trip
    const url = new URL(decoded!.data);
    expect(url.pathname).toBe('/remote/');
    const params = new URLSearchParams(url.hash.replace(/^#/, ''));
    expect(params.get('code')).toBe('GB-4829-KMNP');
    expect(params.get('session')).toBe('gb_0123456789abcdef0123456789abcdef');
    expect(params.get('fp')).toBe('ABCDEFGHJKLMNPQRSTUV');
    expect(params.get('code')).toMatch(/^GB-[2-9]{4}-[A-Z]{4}$/);
    expect(params.get('session')).toMatch(/^[a-zA-Z0-9_-]{1,128}$/);
    expect(params.get('fp')).toMatch(/^[A-Z2-7]{20}$/);
  });

  it('decodes both hash-only and trailing-slash URLs including long custom relay payloads', () => {
    const payloads = [
      'GB-2345-ABCD',
      '#code=GB-7892-WXYZ&session=gb_abcdef0123456789abcdef0123456789&fp=MNPQRSTUVWXYZ234567A',
      'https://ghostbrain.kamalmoayed.workers.dev/remote/#code=GB-9653-QRST&session=gb_fedcba9876543210fedcba9876543210&fp=234567ABCDEFGHJKLMNP'
    ];

    for (const payload of payloads) {
      const matrix = encodeQrMatrix(payload);
      const { data, width, height } = renderMatrixToRgba(matrix, 4, QR_QUIET_ZONE);
      const decoded = jsQR(data, width, height);
      expect(decoded).not.toBeNull();
      expect(decoded!.data).toBe(payload);
    }
  });
});
