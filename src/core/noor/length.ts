export type LengthTier = 'short' | 'medium' | 'long';
export type VerseLengthParam = 'auto' | 'concise' | 'any';
export type LayoutParam = 'full' | 'half_horizontal' | 'half_vertical' | 'quadrant';
export type TierBucket = 'short' | 'short-medium' | 'all';

export function normalizeVerseLength(raw?: string): VerseLengthParam {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'concise' || v === 'any') return v;
  return 'auto';
}

export function parseDeviceWidth(raw?: string): number | undefined {
  const cleaned = (raw ?? '').trim();
  if (!cleaned || cleaned.includes('{{')) return undefined;
  const parsed = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return parsed;
}

/**
 * Resolves which candidate length tiers may be selected based on `verse_length`,
 * `layout`, `width`, `showTransliteration`, and `translation` — preventing overflow
 * on small TRMNL OG (800×480) screens without ever truncating text mid-sentence.
 */
export function resolveAllowedTiers(options: {
  verseLength: VerseLengthParam;
  layout: LayoutParam;
  width?: number;
  showTransliteration: boolean;
  translation: string;
}): { allowedTiers: readonly LengthTier[]; tierBucket: TierBucket } {
  const { verseLength, layout, width, showTransliteration, translation } = options;

  if (verseLength === 'concise' || layout !== 'full') {
    return { allowedTiers: ['short'], tierBucket: 'short' };
  }

  if (verseLength === 'any') {
    return { allowedTiers: ['short', 'medium', 'long'], tierBucket: 'all' };
  }

  // verse_length === 'auto'
  if (width !== undefined && width <= 900) {
    if (translation === 'none') {
      // Arabic-only mode has plenty of vertical room even on 800×480
      return { allowedTiers: ['short', 'medium', 'long'], tierBucket: 'all' };
    }
    if (showTransliteration) {
      // 3 text blocks (Arabic + transliteration + translation): tight budget
      return { allowedTiers: ['short'], tierBucket: 'short' };
    }
    // 2 text blocks (Arabic + translation): allow short & medium, exclude very long
    return { allowedTiers: ['short', 'medium'], tierBucket: 'short-medium' };
  }

  // Large screens (width > 900, e.g., TRMNL X 1872px / Frame 2560px) or unspecified width
  return { allowedTiers: ['short', 'medium', 'long'], tierBucket: 'all' };
}

/**
 * Classifies actual fetched Arabic + translation text length into a display tier
 * so Liquid templates can adapt typography cleanly.
 */
export function classifyLengthTier(arabic: string, translation: string | null): LengthTier {
  const arLen = arabic.length;
  const trLen = translation ? translation.length : 0;

  if (arLen <= 140 && trLen <= 170) return 'short';
  if (arLen <= 220 && trLen <= 260) return 'medium';
  return 'long';
}
