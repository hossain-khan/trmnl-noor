import hbWasm from 'harfbuzzjs/hb.wasm';
import hbjs, { type HbFont, type HbInstance } from 'harfbuzzjs/hbjs.js';
import amiriBoldAsset from './fonts/Amiri-Bold.ttf';
import notoNaskhAsset from './fonts/NotoNaskhArabic-VF.ttf';

export type CalligraphyScript = 'uthmani' | 'indopak';
export type CalligraphySizePreset = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';

const SIZE_PX_MAP: Record<CalligraphySizePreset, number> = {
  sm: 28,
  md: 36,
  lg: 44,
  xl: 54,
  '2xl': 76,
  '3xl': 104,
};

const MIN_FONT_SIZE_PX = 20;
const MAX_FONT_SIZE_PX = 160;
const TRIM_PADDING_PX = 6;

interface LoadedFont {
  font: HbFont;
  upem: number;
}

interface PathBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

let hbPromise: Promise<HbInstance> | null = null;
const fontCache = new Map<CalligraphyScript, LoadedFont>();

async function loadBinaryAsset(asset: unknown, relativeFallbackPath: string): Promise<Uint8Array> {
  if (asset instanceof ArrayBuffer) {
    return new Uint8Array(asset);
  }
  if (ArrayBuffer.isView(asset)) {
    return new Uint8Array(asset.buffer, asset.byteOffset, asset.byteLength);
  }
  // Node / Vitest fallback: Vite imports unknown binary assets as root-relative URL strings
  const { readFile } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const resolved = fileURLToPath(new URL(relativeFallbackPath, import.meta.url).toString());
  const buf = await readFile(resolved);
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

async function getHarfBuzz(): Promise<HbInstance> {
  if (!hbPromise) {
    hbPromise = (async () => {
      // In Cloudflare Workers, `hbWasm` is a pre-compiled WebAssembly.Module
      // (zero Emscripten glue, zero dynamic WebAssembly.Module compilation).
      if (typeof WebAssembly !== 'undefined' && hbWasm instanceof WebAssembly.Module) {
        const result = await WebAssembly.instantiate(hbWasm);
        const raw = result as WebAssembly.Instance | { instance: WebAssembly.Instance };
        const inst = raw instanceof WebAssembly.Instance ? raw : raw.instance;
        return hbjs(inst);
      }

      // Node / Vitest fallback: load hb.wasm bytes from node_modules
      const { readFile } = await import('node:fs/promises');
      const { createRequire } = await import('node:module');
      const req = createRequire(import.meta.url);
      const wasmPath = req.resolve('harfbuzzjs/hb.wasm');
      const wasmBytes = await readFile(wasmPath);
      const result = await WebAssembly.instantiate(wasmBytes);
      const raw = result as WebAssembly.Instance | { instance: WebAssembly.Instance };
      const inst = raw instanceof WebAssembly.Instance ? raw : raw.instance;
      return hbjs(inst);
    })();
  }
  return hbPromise;
}

async function getFont(script: CalligraphyScript): Promise<{ hb: HbInstance; loaded: LoadedFont }> {
  const hb = await getHarfBuzz();
  const cached = fontCache.get(script);
  if (cached) {
    return { hb, loaded: cached };
  }

  const fontBytes =
    script === 'indopak'
      ? await loadBinaryAsset(notoNaskhAsset, './fonts/NotoNaskhArabic-VF.ttf')
      : await loadBinaryAsset(amiriBoldAsset, './fonts/Amiri-Bold.ttf');

  const blob = hb.createBlob(fontBytes);
  const face = hb.createFace(blob, 0);
  const font = hb.createFont(face);
  const upem = face.upem || 1000;
  font.setScale(upem, upem);

  if (script === 'indopak') {
    font.setVariations({ wght: 700 });
  }

  const loaded: LoadedFont = { font, upem };
  fontCache.set(script, loaded);
  return { hb, loaded };
}

/**
 * Extracts exact coordinate bounds in font units from a HarfBuzz SVG path (`M`, `L`, `Q`, `C`, `Z`).
 * All commands emitted by `hbjs_glyph_svg` use absolute `(x, y)` coordinate pairs.
 */
function measureGlyphPathBounds(d: string): PathBounds | null {
  if (!d) return null;
  const nums = d.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 2) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = Number.parseFloat(nums[i]!);
    const y = Number.parseFloat(nums[i + 1]!);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  return Number.isFinite(minX) ? { minX, minY, maxX, maxY } : null;
}

function shapeLine(hb: HbInstance, font: HbFont, text: string) {
  const buffer = hb.createBuffer();
  buffer.addText(text);
  buffer.setDirection('rtl');
  buffer.setScript('Arab');
  buffer.setLanguage('ar');
  hb.shape(font, buffer);
  const glyphs = buffer.json();
  buffer.destroy();
  const totalAdvance = glyphs.reduce((sum, g) => sum + g.ax, 0);
  return { glyphs, totalAdvance };
}

function wrapArabicLines(
  hb: HbInstance,
  font: HbFont,
  text: string,
  maxAdvanceUnits: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = words[0]!;

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    const { totalAdvance } = shapeLine(hb, font, candidate);
    if (totalAdvance <= maxAdvanceUnits) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i]!;
    }
  }
  lines.push(current);
  return lines;
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Resolves `size` query param from named presets (`sm`, `md`, `lg`, `xl`, `2xl`, `3xl`)
 * or an explicit numeric pixel value (clamped 20–160px).
 */
export function resolveCalligraphyFontSize(raw?: string): { fontSizePx: number; sizeKey: string } {
  const cleaned = (raw ?? '').trim().toLowerCase();
  if (cleaned in SIZE_PX_MAP) {
    const preset = cleaned as CalligraphySizePreset;
    return { fontSizePx: SIZE_PX_MAP[preset], sizeKey: preset };
  }
  if (/^\d+$/.test(cleaned)) {
    const parsed = Number.parseInt(cleaned, 10);
    const clamped = Math.max(MIN_FONT_SIZE_PX, Math.min(MAX_FONT_SIZE_PX, parsed));
    return { fontSizePx: clamped, sizeKey: `${clamped}px` };
  }
  return { fontSizePx: SIZE_PX_MAP.lg, sizeKey: 'lg' };
}

export function clampCalligraphyWidth(raw?: string): number {
  const parsed = Number.parseInt((raw ?? '').trim(), 10);
  if (!Number.isFinite(parsed)) return 720;
  return Math.max(240, Math.min(2400, parsed));
}

export function parseTrimFlag(raw?: string): boolean {
  const cleaned = (raw ?? '').trim().toLowerCase();
  if (cleaned === 'false' || cleaned === '0' || cleaned === 'no') return false;
  return true;
}

/**
 * Renders full RTL-shaped Arabic calligraphy (with contextual letter joining,
 * ligatures, and OpenType GPOS diacritic positioning via HarfBuzz WASM) into a
 * crisp pure-monochrome SVG.
 *
 * By default (`trim = true`), trims `viewBox`, `width`, and `height` tightly to
 * the actual shaped glyph bounds + small consistent padding so short verses and
 * high-res displays (TRMNL X, Frame) scale cleanly without wasted whitespace.
 */
export async function renderArabicCalligraphySvg(options: {
  text: string;
  script: CalligraphyScript;
  width: number;
  fontSizePx: number;
  trim?: boolean;
  ariaLabel?: string;
}): Promise<string> {
  const { text, script, width, fontSizePx, trim = true, ariaLabel } = options;
  const { hb, loaded } = await getFont(script);
  const { font, upem } = loaded;

  const scale = fontSizePx / upem;
  const wrapPaddingX = Math.round(fontSizePx * 0.3);
  const maxLinePx = Math.max(120, width - wrapPaddingX * 2);
  const maxAdvanceUnits = maxLinePx / scale;

  const lines = wrapArabicLines(hb, font, text, maxAdvanceUnits);
  const shapedLines = lines.map((line) => shapeLine(hb, font, line));

  const lineHeight = Math.round(fontSizePx * 2.15);
  const topPadding = Math.round(fontSizePx * 1.25);
  const bottomPadding = Math.round(fontSizePx * 0.85);
  const fullHeight = Math.max(
    lineHeight,
    topPadding + Math.max(0, shapedLines.length - 1) * lineHeight + bottomPadding,
  );

  const maxRenderedWidth = shapedLines.reduce(
    (max, l) => Math.max(max, Math.ceil(l.totalAdvance * scale) + wrapPaddingX * 2),
    0,
  );
  const fullWidth = Math.max(width, maxRenderedWidth);

  const pathCache = new Map<number, string>();
  const boundsCache = new Map<number, PathBounds | null>();
  const elements: string[] = [];

  let inkMinX = Infinity;
  let inkMinY = Infinity;
  let inkMaxX = -Infinity;
  let inkMaxY = -Infinity;

  shapedLines.forEach((line, lineIdx) => {
    const linePx = line.totalAdvance * scale;
    const startX = (fullWidth - linePx) / 2;
    const baselineY = topPadding + lineIdx * lineHeight;

    let cursorX = 0;
    let cursorY = 0;

    for (const glyph of line.glyphs) {
      let d = pathCache.get(glyph.g);
      if (d === undefined) {
        d = font.glyphToPath(glyph.g);
        pathCache.set(glyph.g, d);
        boundsCache.set(glyph.g, measureGlyphPathBounds(d));
      }

      if (d) {
        const tx = startX + (cursorX + glyph.dx) * scale;
        const ty = baselineY - (cursorY + glyph.dy) * scale;
        const xStr = tx.toFixed(2);
        const yStr = ty.toFixed(2);
        const sStr = scale.toFixed(5);
        elements.push(`<path d="${d}" transform="translate(${xStr},${yStr}) scale(${sStr},-${sStr})"/>`);

        const gb = boundsCache.get(glyph.g);
        if (gb) {
          // Font Y is flipped via scale(s, -s): svgY = ty - fontY * scale
          const gx1 = tx + gb.minX * scale;
          const gx2 = tx + gb.maxX * scale;
          const gy1 = ty - gb.maxY * scale;
          const gy2 = ty - gb.minY * scale;
          if (gx1 < inkMinX) inkMinX = gx1;
          if (gx2 > inkMaxX) inkMaxX = gx2;
          if (gy1 < inkMinY) inkMinY = gy1;
          if (gy2 > inkMaxY) inkMaxY = gy2;
        }
      }

      cursorX += glyph.ax;
      cursorY += glyph.ay;
    }
  });

  const label = escapeXmlAttr(ariaLabel ?? 'Arabic Calligraphy');

  if (trim && Number.isFinite(inkMinX) && inkMaxX > inkMinX && inkMaxY > inkMinY) {
    const trimmedWidth = Math.max(1, Math.ceil(inkMaxX - inkMinX + TRIM_PADDING_PX * 2));
    const trimmedHeight = Math.max(1, Math.ceil(inkMaxY - inkMinY + TRIM_PADDING_PX * 2));
    const offsetX = (TRIM_PADDING_PX - inkMinX).toFixed(2);
    const offsetY = (TRIM_PADDING_PX - inkMinY).toFixed(2);

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${trimmedWidth} ${trimmedHeight}" width="${trimmedWidth}" height="${trimmedHeight}" role="img" aria-label="${label}">`,
      `<g fill="#000000" transform="translate(${offsetX},${offsetY})">`,
      ...elements,
      `</g>`,
      `</svg>`,
    ].join('');
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fullWidth} ${fullHeight}" width="${fullWidth}" height="${fullHeight}" role="img" aria-label="${label}">`,
    `<g fill="#000000">`,
    ...elements,
    `</g>`,
    `</svg>`,
  ].join('');
}
