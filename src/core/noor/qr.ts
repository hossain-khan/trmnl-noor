import qrcode from 'qrcode-generator';

const ALLOWED_QR_HOSTS = new Set([
  'quran.com',
  'www.quran.com',
  'sunnah.com',
  'www.sunnah.com',
]);

/**
 * Validates that a QR target URL uses HTTPS and points strictly to quran.com or sunnah.com.
 */
export function isAllowedQrUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 256) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && ALLOWED_QR_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Generates a crisp 1-bit SVG QR code (pure #000000 on #FFFFFF, shape-rendering="crispEdges")
 * optimized for e-ink displays with zero dithering blur.
 */
export function generateOneBitQrSvg(url: string, quietZone = 2): string {
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();

  const count = qr.getModuleCount();
  const size = count + quietZone * 2;
  const paths: string[] = [];

  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) {
        paths.push(`M${col + quietZone},${row + quietZone}h1v1h-1z`);
      }
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR Code">`,
    `<rect width="${size}" height="${size}" fill="#ffffff"/>`,
    `<path d="${paths.join('')}" fill="#000000"/>`,
    `</svg>`,
  ].join('');
}
