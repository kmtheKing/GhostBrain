import type { SVGProps } from 'react';
import QRCode from 'qrcode';

/**
 * ISO/IEC 18004 QR Code Encoder backed by the standard `qrcode` library
 * (Byte/Auto Mode, ECC Level M, automatic optimal mask selection).
 * Mandatory 4-module quiet zone ensures reliable scanning across phone cameras.
 */
export const QR_QUIET_ZONE = 4;

export function encodeQrMatrix(value: string): boolean[][] {
  if (!value) throw new Error('QR payload cannot be empty');
  const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
  const { size, data } = qr.modules;
  const matrix: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(data[r * size + c] !== 0);
    }
    matrix.push(row);
  }
  return matrix;
}

export interface QrCodeSvgProps extends SVGProps<SVGSVGElement> {
  value: string;
  size?: number;
  label?: string;
}

export function QrCodeSvg({
  value,
  size = 180,
  label = 'Desktop pairing QR code',
  ...rest
}: QrCodeSvgProps) {
  const matrix = encodeQrMatrix(value);
  const quietZone = QR_QUIET_ZONE;
  const total = matrix.length + quietZone * 2;
  const pathParts: string[] = [];
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        pathParts.push(`M${c + quietZone},${r + quietZone}h1v1h-1z`);
      }
    }
  }

  return (
    <svg
      role="img"
      aria-label={label}
      data-qr-payload={value}
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      style={{ background: '#ffffff', borderRadius: 8, display: 'block' }}
      {...rest}
    >
      <rect width={total} height={total} fill="#ffffff" />
      <path d={pathParts.join('')} fill="#000000" />
    </svg>
  );
}
