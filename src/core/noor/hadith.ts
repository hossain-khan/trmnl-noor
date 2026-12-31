import { pickDaily } from './date.js';
import { upstreamFetchJson } from './fetch.js';
import curatedHadithRaw from './data/curated-hadith.json';
import fallbackHadithRaw from './data/fallback-hadith.json';
import { classifyLengthTier, type LengthTier, type TierBucket } from './length.js';
import { toArabicIndic } from './quran.js';

export type HadithCollection =
  | 'nawawi'
  | 'bukhari'
  | 'muslim'
  | 'riyadussalihin'
  | 'abudawud'
  | 'tirmidhi';

export interface CuratedHadithRef {
  collection: HadithCollection;
  number: number;
  short: boolean;
  length_tier: LengthTier;
}

export interface FallbackHadith {
  collection: HadithCollection;
  number: number;
  short: boolean;
  length_tier: LengthTier;
  arabic: string;
  translation: string;
  reference: string;
  arabic_reference: string;
  grade: string;
}

export interface HadithFetchResult {
  ref: string;
  arabic: string;
  translation: string;
  reference: string;
  arabic_reference: string;
  grade: string;
  length_tier: LengthTier;
  source_url: string;
  provider_used: 'fawazahmed0-jsdelivr' | 'fawazahmed0-github' | 'local-fallback';
}

export const CURATED_HADITH: readonly CuratedHadithRef[] =
  curatedHadithRaw as readonly CuratedHadithRef[];
export const FALLBACK_HADITH: readonly FallbackHadith[] =
  fallbackHadithRaw as readonly FallbackHadith[];

const COLLECTION_META: Record<
  HadithCollection,
  { en: string; ar: string; sunnahSlug: string; defaultGrade: string }
> = {
  nawawi: {
    en: '40 Hadith Nawawi',
    ar: 'الأربعون النووية',
    sunnahSlug: 'nawawi40',
    defaultGrade: 'Sahih',
  },
  bukhari: {
    en: 'Sahih al-Bukhari',
    ar: 'صحيح البخاري',
    sunnahSlug: 'bukhari',
    defaultGrade: 'Sahih',
  },
  muslim: {
    en: 'Sahih Muslim',
    ar: 'صحيح مسلم',
    sunnahSlug: 'muslim',
    defaultGrade: 'Sahih',
  },
  riyadussalihin: {
    en: 'Riyad as-Salihin',
    ar: 'رياض الصالحين',
    sunnahSlug: 'riyadussalihin',
    defaultGrade: 'Sahih',
  },
  abudawud: {
    en: 'Sunan Abi Dawud',
    ar: 'سنن أبي داود',
    sunnahSlug: 'abudawud',
    defaultGrade: 'Sahih',
  },
  tirmidhi: {
    en: 'Jami at-Tirmidhi',
    ar: 'جامع الترمذي',
    sunnahSlug: 'tirmidhi',
    defaultGrade: 'Hasan Sahih',
  },
};

export function buildSunnahUrl(collection: HadithCollection, number: number): string {
  const slug = COLLECTION_META[collection].sunnahSlug;
  return `https://sunnah.com/${slug}:${number}`;
}

/**
 * Strips trailing source/grade citation footnotes appended to Hadith body text
 * (e.g. Nawawi #33: "A hasan hadith, related by al-Bayhaqi..." / "حَدِيثٌ حَسَنٌ، رَوَاهُ الْبَيْهَقِيُّ...")
 * since `grade` and `reference` are already returned as dedicated fields.
 */
export function cleanHadithText(text: string, lang: 'en' | 'ar'): string {
  // Normalize HTML line-break tags that some upstream editions (e.g., Nawawi) embed
  const original = text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!original) return '';

  let cleaned = original;

  if (lang === 'en') {
    const patterns: RegExp[] = [
      // Bracketed/parenthesized trailing citations: [Related by al-Bukhari and Muslim]
      /\s*[\[(]\s*(?:related|narrated|transmitted|reported|collected|recorded)\s+by\b[\s\S]*$/i,
      // Standalone trailing bracketed collection tags: [Al-Bukhari] [Muslim], [Bukhari and Muslim], (Muslim)
      /(?:\s*[\[(]\s*(?:(?:Al-|At-|An-|Ash-)?(?:Bukhari|Muslim|Tirmidhi|Bayhaqi|Nawawi|Ahmad|Abu\s+Dawud|Nasa['’]?i|Ibn\s+Majah|Malik|Hakim|Darimi|Tabarani|Sahihain)(?:\s*(?:and|&|,)\s*(?:Al-|At-|An-|Ash-)?(?:Bukhari|Muslim|Tirmidhi|Bayhaqi|Nawawi|Ahmad|Abu\s+Dawud|Nasa['’]?i|Ibn\s+Majah|Malik|Hakim))?)\s*[\])])+\s*$/i,
      // "A hasan/sahih/good/sound hadith, related by al-Bayhaqi..."
      /\s*(?:A|An|This is a)\s+(?:hasan|sahih|good|sound|fine|authentic)(?:\s+and\s+(?:good|sound|sahih|hasan))?\s+hadith[\s\S]*$/i,
      // "It was related/narrated/transmitted by ..." or "Related/Narrated/Transmitted by ..."
      /\s*(?:It was\s+)?(?:related|narrated|transmitted|reported|collected|recorded)\s+by\b[\s\S]*$/i,
      // "At-Tirmidhi said: It is a good and sound hadith."
      /\s*(?:Al-|At-|An-)?(?:Tirmidhi|Bukhari|Muslim|Bayhaqi|Nawawi|Ahmad|Abu Dawud|Nasa'i)\s+said\s*:\s*(?:it is\s+)?(?:a\s+)?(?:good|sound|hasan|sahih)[\s\S]*$/i,
    ];

    for (const pattern of patterns) {
      cleaned = cleaned.replace(pattern, '').trim();
    }
  } else {
    const d = '[\\u064B-\\u065F\\u0670]*';
    const patterns: RegExp[] = [
      // Trailing "[رواه البخاري...]" or "(رواه مسلم...)"
      new RegExp(`\\s*[\\[(]\\s*ر${d}و${d}ا${d}ه${d}\\s+[\\s\\S]*$`),
      // Trailing "حَدِيثٌ حَسَنٌ، رَوَاهُ ..." / "حديث صحيح رواه ..."
      new RegExp(
        `(?:\\s*[.،؛:«"']\\s*|\\s+)ح${d}د${d}ي${d}ث${d}\\s+(?:ح${d}س${d}ن${d}|ص${d}ح${d}ي${d}ح${d})[\\s\\S]*$`,
      ),
      // Trailing "رَوَاهُ الْبُخَارِيُّ..." / "وَرَوَاهُ ..." / "أَخْرَجَهُ ..."
      new RegExp(
        `(?:\\s*[.،؛:«"']\\s*|\\s+)(?:و${d})?(?:ر${d}و${d}ا${d}ه${d}|أ${d}خ${d}ر${d}ج${d}ه${d})\\s+[\\s\\S]*$`,
      ),
      // Trailing "مُتَّفَقٌ عَلَيْهِ"
      new RegExp(`(?:\\s*[.،؛:«"']\\s*|\\s+)م${d}ت${d}ف${d}ق${d}\\s+ع${d}ل${d}ي${d}ه${d}[\\s\\S]*$`),
    ];

    for (const pattern of patterns) {
      cleaned = cleaned.replace(pattern, '').trim();
    }
  }

  // Clean up dangling trailing punctuation/whitespace if left behind after stripping
  cleaned = cleaned.replace(/\s+([.,;،؛])/, '$1').trim();

  // Safety guard: never strip away the entire hadith body
  return cleaned.length >= 10 ? cleaned : original;
}

export function findAllowlistedHadithRef(rawRef: string | undefined): CuratedHadithRef | null {
  if (!rawRef) return null;
  const match = rawRef.trim().toLowerCase().match(/^([a-z]+):(\d{1,5})$/);
  if (!match) return null;
  const collection = match[1]!;
  const number = Number.parseInt(match[2]!, 10);

  const curated = CURATED_HADITH.find((h) => h.collection === collection && h.number === number);
  if (curated) return curated;

  const fallback = FALLBACK_HADITH.find((h) => h.collection === collection && h.number === number);
  if (fallback) {
    return {
      collection: fallback.collection,
      number: fallback.number,
      short: fallback.short,
      length_tier: fallback.length_tier,
    };
  }
  return null;
}

export function selectHadithRef(options: {
  dayIndex: number;
  selectionMode: 'curated' | 'sequential' | 'random';
  allowedTiers: readonly LengthTier[];
  tierBucket: TierBucket;
}): CuratedHadithRef {
  const { dayIndex, selectionMode, allowedTiers, tierBucket } = options;
  const pool = CURATED_HADITH.filter((h) => allowedTiers.includes(h.length_tier));
  const effectivePool = pool.length > 0 ? pool : CURATED_HADITH;

  if (selectionMode === 'random') {
    return effectivePool[Math.floor(Math.random() * effectivePool.length)]!;
  }
  if (selectionMode === 'sequential') {
    const idx = ((dayIndex % effectivePool.length) + effectivePool.length) % effectivePool.length;
    return effectivePool[idx]!;
  }
  return pickDaily(effectivePool, dayIndex, `noor:hadith:${tierBucket}`);
}

interface FawazHadithResponse {
  hadiths?: Array<{
    hadithnumber?: number;
    text?: string;
    grades?: Array<{ name?: string; grade?: string }>;
  }>;
}

async function fetchFromFawazHadithBase(options: {
  baseUrl: string;
  provider: 'fawazahmed0-jsdelivr' | 'fawazahmed0-github';
  ref: CuratedHadithRef;
  userAgent?: string;
}): Promise<HadithFetchResult | null> {
  const { baseUrl, provider, ref, userAgent } = options;
  const meta = COLLECTION_META[ref.collection];

  try {
    const [engRes, araRes] = await Promise.all([
      upstreamFetchJson<FawazHadithResponse>(
        `${baseUrl}/eng-${ref.collection}/${ref.number}.min.json`,
        { timeoutMs: 3500, userAgent },
      ),
      upstreamFetchJson<FawazHadithResponse>(
        `${baseUrl}/ara-${ref.collection}/${ref.number}.min.json`,
        { timeoutMs: 3500, userAgent },
      ).catch(() => null),
    ]);

    const engItem = engRes?.hadiths?.[0];
    const rawTranslation = engItem?.text?.trim();
    if (!rawTranslation) return null;

    const translation = cleanHadithText(rawTranslation, 'en');
    const rawArabic = araRes?.hadiths?.[0]?.text?.trim() ?? '';
    const arabic = rawArabic ? cleanHadithText(rawArabic, 'ar') : '';
    const grade =
      engItem?.grades?.find((g) => g.grade && g.grade.trim().length > 0)?.grade?.trim() ??
      meta.defaultGrade;

    return {
      ref: `${ref.collection}:${ref.number}`,
      arabic,
      translation,
      reference: `${meta.en} • ${ref.number}`,
      arabic_reference: `${meta.ar} • ${toArabicIndic(ref.number)}`,
      grade,
      length_tier: classifyLengthTier(arabic, translation),
      source_url: buildSunnahUrl(ref.collection, ref.number),
      provider_used: provider,
    };
  } catch {
    return null;
  }
}

export async function fetchHadithWithFailover(options: {
  ref: CuratedHadithRef;
  dayIndex: number;
  allowedTiers: readonly LengthTier[];
  userAgent?: string;
}): Promise<HadithFetchResult> {
  const { ref, dayIndex, allowedTiers, userAgent } = options;

  // Tier 1: jsDelivr CDN
  const tier1 = await fetchFromFawazHadithBase({
    baseUrl: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions',
    provider: 'fawazahmed0-jsdelivr',
    ref,
    userAgent,
  });
  if (tier1) return tier1;

  // Tier 2: Raw GitHub mirror
  const tier2 = await fetchFromFawazHadithBase({
    baseUrl: 'https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions',
    provider: 'fawazahmed0-github',
    ref,
    userAgent,
  });
  if (tier2) return tier2;

  // Tier 3: Bundled local offline fallback (respecting allowed length tiers)
  const fallbackPool = FALLBACK_HADITH.filter((h) => allowedTiers.includes(h.length_tier));
  const effectiveFallback = fallbackPool.length > 0 ? fallbackPool : FALLBACK_HADITH;
  const local =
    effectiveFallback.find((h) => h.collection === ref.collection && h.number === ref.number) ??
    pickDaily(effectiveFallback, dayIndex, 'noor:hadith:fallback');

  return {
    ref: `${local.collection}:${local.number}`,
    arabic: local.arabic,
    translation: local.translation,
    reference: local.reference,
    arabic_reference: local.arabic_reference,
    grade: local.grade,
    length_tier: classifyLengthTier(local.arabic, local.translation),
    source_url: buildSunnahUrl(local.collection, local.number),
    provider_used: 'local-fallback',
  };
}
