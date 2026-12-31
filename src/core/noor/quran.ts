import { pickDaily } from './date.js';
import { upstreamFetchJson } from './fetch.js';
import curatedAyatRaw from './data/curated-ayat.json';
import fallbackAyatRaw from './data/fallback-ayat.json';
import { classifyLengthTier, type LengthTier, type TierBucket } from './length.js';

export interface CuratedAyahRef {
  surah: number;
  ayah: number;
  short: boolean;
  length_tier: LengthTier;
}

export interface FallbackAyah {
  surah: number;
  ayah: number;
  short: boolean;
  length_tier: LengthTier;
  arabic: string;
  translation: string;
  transliteration: string;
  surah_en: string;
  surah_ar: string;
}

export interface QuranFetchResult {
  ref: string;
  arabic: string;
  translation: string | null;
  transliteration: string | null;
  reference: string;
  arabic_reference: string;
  length_tier: LengthTier;
  source_url: string;
  provider_used: 'alquran.cloud' | 'fawazahmed0-quran' | 'local-fallback';
}

export const CURATED_AYAT: readonly CuratedAyahRef[] = curatedAyatRaw as readonly CuratedAyahRef[];
export const FALLBACK_AYAT: readonly FallbackAyah[] = fallbackAyatRaw as readonly FallbackAyah[];

export const SUPPORTED_TRANSLATIONS = [
  'en.sahih',
  'en.clearquran',
  'bn.bengali',
  'ur.jalandhry',
  'fr.hamidullah',
  'id.indonesian',
  'tr.diyanet',
  'none',
] as const;

export type TranslationKey = (typeof SUPPORTED_TRANSLATIONS)[number];

const ALQURAN_EDITION_MAP: Record<Exclude<TranslationKey, 'none'>, string> = {
  'en.sahih': 'en.sahih',
  'en.clearquran': 'en.sahih', // AlQuran Cloud doesn't host Khattab; falls back cleanly to Saheeh Intl
  'bn.bengali': 'bn.bengali',
  'ur.jalandhry': 'ur.jalandhry',
  'fr.hamidullah': 'fr.hamidullah',
  'id.indonesian': 'id.indonesian',
  'tr.diyanet': 'tr.diyanet',
};

const FAWAZ_EDITION_MAP: Record<Exclude<TranslationKey, 'none'>, string> = {
  'en.sahih': 'eng-ummmuhammad',
  'en.clearquran': 'eng-mustafakhattaba',
  'bn.bengali': 'ben-muhiuddinkhan',
  'ur.jalandhry': 'urd-fatehmuhammadja',
  'fr.hamidullah': 'fra-muhammadhamidul',
  'id.indonesian': 'ind-indonesianislam',
  'tr.diyanet': 'tur-diyanetisleri',
};

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

export function toArabicIndic(num: number): string {
  return String(num).replace(/\d/g, (d) => ARABIC_INDIC_DIGITS[Number(d)] ?? d);
}

export function normalizeTranslation(raw?: string): TranslationKey {
  const cleaned = (raw ?? '').trim().toLowerCase();
  if ((SUPPORTED_TRANSLATIONS as readonly string[]).includes(cleaned)) {
    return cleaned as TranslationKey;
  }
  return 'en.sahih';
}

export function findAllowlistedAyahRef(rawRef: string | undefined): CuratedAyahRef | null {
  if (!rawRef) return null;
  const match = rawRef.trim().match(/^(\d{1,3}):(\d{1,3})$/);
  if (!match) return null;
  const surah = Number.parseInt(match[1]!, 10);
  const ayah = Number.parseInt(match[2]!, 10);

  const curated = CURATED_AYAT.find((a) => a.surah === surah && a.ayah === ayah);
  if (curated) return curated;

  const fallback = FALLBACK_AYAT.find((a) => a.surah === surah && a.ayah === ayah);
  if (fallback) {
    return {
      surah: fallback.surah,
      ayah: fallback.ayah,
      short: fallback.short,
      length_tier: fallback.length_tier,
    };
  }
  return null;
}

export function selectAyahRef(options: {
  dayIndex: number;
  selectionMode: 'curated' | 'sequential' | 'random';
  allowedTiers: readonly LengthTier[];
  tierBucket: TierBucket;
}): CuratedAyahRef {
  const { dayIndex, selectionMode, allowedTiers, tierBucket } = options;
  const pool = CURATED_AYAT.filter((a) => allowedTiers.includes(a.length_tier));
  const effectivePool = pool.length > 0 ? pool : CURATED_AYAT;

  if (selectionMode === 'random') {
    return effectivePool[Math.floor(Math.random() * effectivePool.length)]!;
  }
  if (selectionMode === 'sequential') {
    const idx = ((dayIndex % effectivePool.length) + effectivePool.length) % effectivePool.length;
    return effectivePool[idx]!;
  }
  return pickDaily(effectivePool, dayIndex, `noor:quran:${tierBucket}`);
}

interface AlQuranEditionData {
  text?: string;
  surah?: {
    number?: number;
    name?: string;
    englishName?: string;
  };
  numberInSurah?: number;
  edition?: {
    identifier?: string;
  };
}

interface AlQuranMultiResponse {
  code?: number;
  data?: AlQuranEditionData[];
}

interface FawazAyahResponse {
  chapter?: number;
  verse?: number;
  text?: string;
}

async function fetchFromAlQuranCloud(options: {
  surah: number;
  ayah: number;
  translation: TranslationKey;
  showTransliteration: boolean;
  userAgent?: string;
}): Promise<QuranFetchResult | null> {
  const { surah, ayah, translation, showTransliteration, userAgent } = options;

  const editions: string[] = ['quran-uthmani'];
  if (translation !== 'none') {
    editions.push(ALQURAN_EDITION_MAP[translation]);
  }
  if (showTransliteration) {
    editions.push('en.transliteration');
  }

  try {
    const url = `https://api.alquran.cloud/v1/ayah/${surah}:${ayah}/editions/${editions.join(',')}`;
    const res = await upstreamFetchJson<AlQuranMultiResponse>(url, {
      timeoutMs: 3500,
      userAgent,
    });

    const list = res.data;
    if (!Array.isArray(list) || list.length === 0) return null;

    const arabicEntry = list[0];
    if (!arabicEntry?.text) return null;

    const transEntry =
      translation !== 'none'
        ? list.find((e) => e.edition?.identifier === ALQURAN_EDITION_MAP[translation]) ?? list[1]
        : undefined;
    const translitEntry = showTransliteration
      ? list.find((e) => e.edition?.identifier === 'en.transliteration')
      : undefined;

    const arabic = arabicEntry.text.trim();
    const translated = translation === 'none' ? null : (transEntry?.text?.trim() ?? null);
    const surahEn = arabicEntry.surah?.englishName ?? `Surah ${surah}`;
    const surahAr = arabicEntry.surah?.name ?? `سورة ${toArabicIndic(surah)}`;

    return {
      ref: `${surah}:${ayah}`,
      arabic,
      translation: translated,
      transliteration: showTransliteration ? (translitEntry?.text?.trim() ?? null) : null,
      reference: `${surahEn} • ${surah}:${ayah}`,
      arabic_reference: `${surahAr} • ${toArabicIndic(ayah)}`,
      length_tier: classifyLengthTier(arabic, translated),
      source_url: `https://quran.com/${surah}/${ayah}`,
      provider_used: 'alquran.cloud',
    };
  } catch {
    return null;
  }
}

async function fetchFromFawazQuran(options: {
  surah: number;
  ayah: number;
  translation: TranslationKey;
  showTransliteration: boolean;
  userAgent?: string;
}): Promise<QuranFetchResult | null> {
  const { surah, ayah, translation, showTransliteration, userAgent } = options;
  const base = 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions';

  try {
    const [arabicRes, transRes, translitRes] = await Promise.all([
      upstreamFetchJson<FawazAyahResponse>(
        `${base}/ara-quranuthmanihaf/${surah}/${ayah}.min.json`,
        { timeoutMs: 3500, userAgent },
      ),
      translation !== 'none'
        ? upstreamFetchJson<FawazAyahResponse>(
            `${base}/${FAWAZ_EDITION_MAP[translation]}/${surah}/${ayah}.min.json`,
            { timeoutMs: 3500, userAgent },
          ).catch(() => null)
        : Promise.resolve(null),
      showTransliteration
        ? upstreamFetchJson<FawazAyahResponse>(`${base}/ara-quran-la1/${surah}/${ayah}.min.json`, {
            timeoutMs: 3500,
            userAgent,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);

    if (!arabicRes?.text) return null;

    const arabic = arabicRes.text.trim();
    const translated = translation === 'none' ? null : (transRes?.text?.trim() ?? null);
    const fallbackMatch = FALLBACK_AYAT.find((a) => a.surah === surah && a.ayah === ayah);
    const surahEn = fallbackMatch?.surah_en ?? `Surah ${surah}`;
    const surahAr = fallbackMatch?.surah_ar ?? `سورة ${toArabicIndic(surah)}`;

    return {
      ref: `${surah}:${ayah}`,
      arabic,
      translation: translated,
      transliteration: showTransliteration ? (translitRes?.text?.trim() ?? null) : null,
      reference: `${surahEn} • ${surah}:${ayah}`,
      arabic_reference: `${surahAr} • ${toArabicIndic(ayah)}`,
      length_tier: classifyLengthTier(arabic, translated),
      source_url: `https://quran.com/${surah}/${ayah}`,
      provider_used: 'fawazahmed0-quran',
    };
  } catch {
    return null;
  }
}

export async function fetchQuranAyahWithFailover(options: {
  ref: CuratedAyahRef;
  dayIndex: number;
  translation: TranslationKey;
  showTransliteration: boolean;
  allowedTiers: readonly LengthTier[];
  userAgent?: string;
}): Promise<QuranFetchResult> {
  const { ref, dayIndex, translation, showTransliteration, allowedTiers, userAgent } = options;

  // Tier 1: AlQuran Cloud (single multi-edition request)
  const tier1 = await fetchFromAlQuranCloud({
    surah: ref.surah,
    ayah: ref.ayah,
    translation,
    showTransliteration,
    userAgent,
  });
  if (tier1) return tier1;

  // Tier 2: fawazahmed0/quran-api via jsDelivr CDN
  const tier2 = await fetchFromFawazQuran({
    surah: ref.surah,
    ayah: ref.ayah,
    translation,
    showTransliteration,
    userAgent,
  });
  if (tier2) return tier2;

  // Tier 3: Bundled local offline fallback (respecting allowed length tiers)
  const fallbackPool = FALLBACK_AYAT.filter((a) => allowedTiers.includes(a.length_tier));
  const effectiveFallback = fallbackPool.length > 0 ? fallbackPool : FALLBACK_AYAT;
  const local =
    effectiveFallback.find((a) => a.surah === ref.surah && a.ayah === ref.ayah) ??
    pickDaily(effectiveFallback, dayIndex, 'noor:quran:fallback');

  const translated = translation === 'none' ? null : local.translation;
  return {
    ref: `${local.surah}:${local.ayah}`,
    arabic: local.arabic,
    translation: translated,
    transliteration: showTransliteration ? local.transliteration : null,
    reference: `${local.surah_en} • ${local.surah}:${local.ayah}`,
    arabic_reference: `${local.surah_ar} • ${toArabicIndic(local.ayah)}`,
    length_tier: classifyLengthTier(local.arabic, translated),
    source_url: `https://quran.com/${local.surah}/${local.ayah}`,
    provider_used: 'local-fallback',
  };
}
