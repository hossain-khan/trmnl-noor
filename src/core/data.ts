import { FALLBACK_HADITH } from "./noor/hadith.js";
import type { PluginStore } from "./store.js";
import {
  DEFAULT_PREFERENCES,
  type ContentType,
  type FrameStyle,
  type NoorDailyPayload,
  type PluginInstallation,
  type ScriptStyle,
  type SelectionMode,
  type TranslationCode,
  type TrmnlMarkupMetadata,
  type UserPreferences,
  type VerseLength,
} from "./trmnl/types.js";

export const CONTENT_TYPES: ReadonlyArray<{ id: ContentType; label: string; description: string }> = [
  { id: "quran", label: "Daily Quran Ayah", description: "A verse from the Noble Quran each day" },
  { id: "hadith", label: "Daily Sahih Hadith", description: "Nawawi, Sahih al-Bukhari & Sahih Muslim" },
  { id: "both", label: "Alternate Daily", description: "Switch between Quran and Hadith day by day" },
];

export const TRANSLATIONS: ReadonlyArray<{ id: TranslationCode; label: string; language: string }> = [
  { id: "en.sahih", label: "English (Saheeh International)", language: "English" },
  { id: "en.clearquran", label: "English (The Clear Quran)", language: "English" },
  { id: "bn.bengali", label: "Bangla (Taisirul Quran)", language: "Bangla" },
  { id: "ur.jalandhry", label: "Urdu (Jalandhry)", language: "Urdu" },
  { id: "fr.hamidullah", label: "French (Hamidullah)", language: "French" },
  { id: "id.indonesian", label: "Indonesian (Kemenag)", language: "Indonesian" },
  { id: "tr.diyanet", label: "Turkish (Diyanet)", language: "Turkish" },
  { id: "none", label: "Arabic Only", language: "None" },
];

export const SCRIPTS: ReadonlyArray<{ id: ScriptStyle; label: string; description: string }> = [
  { id: "uthmani", label: "Uthmani (Amiri)", description: "Classical Medina mushaf typography" },
  { id: "indopak", label: "IndoPak (Noto Naskh)", description: "South Asian Naskh script styling" },
];

export const FRAME_STYLES: ReadonlyArray<{ id: FrameStyle; label: string; description: string }> = [
  { id: "andalusian", label: "Andalusian Rub el Hizb", description: "8-point corner medallions & Ottoman cartouche" },
  { id: "arch", label: "Mihrab & Fanoos Lantern", description: "Pointed arch header with hanging lantern" },
  { id: "geometric_band", label: "Square Kufic Fretwork", description: "Banna'i stepped geometric border strip" },
  { id: "minimal", label: "Manuscript Cartouche", description: "Minimal pointed ogee cartouche & twin finials" },
];

export const SELECTION_MODES: ReadonlyArray<{ id: SelectionMode; label: string; description: string }> = [
  { id: "curated", label: "Curated Collection (Daily)", description: "Hand-picked reflections rotated daily" },
  { id: "sequential", label: "Sequential Journey (Daily)", description: "Progress in order day by day" },
  { id: "random", label: "Random on Every Refresh", description: "A fresh passage on every display update" },
];

export const VERSE_LENGTHS: ReadonlyArray<{ id: VerseLength; label: string; description: string }> = [
  { id: "auto", label: "Auto (Fit Screen)", description: "Match passage size to your TRMNL display" },
  { id: "concise", label: "Concise Only", description: "Shorter verses ideal for quadrant & compact views" },
  { id: "any", label: "All Lengths", description: "Include full-length verses and hadiths" },
];

export const SAMPLE_PREVIEW_PAYLOAD: NoorDailyPayload = {
  has_data: true,
  type: "quran",
  arabic: "يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوا۟ ٱسْتَعِينُوا۟ بِٱلصَّبْرِ وَٱلصَّلَوٰةِ ۚ إِنَّ ٱللَّهَ مَعَ ٱلصَّٰبِرِينَ",
  arabic_image_url:
    "/api/calligraphy?type=quran&ref=2%3A153&script=uthmani&width=1440&size=lg&format=svg",
  translation: "O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient.",
  transliteration: "Yaaa ayyuhal laazeena aamanus ta'eenoo bissabri was Salaah; innal laaha ma'as-saabireen",
  reference: "Al-Baqarah • 2:153",
  arabic_reference: "سورة البقرة • ١٥٣",
  grade: null,
  source_url: "https://quran.com/2/153",
  provider_used: "alquran.cloud",
  date: "2026-12-30",
};

const DEFAULT_FALLBACK_HADITH = FALLBACK_HADITH[0]!;

export const SAMPLE_HADITH_PREVIEW_PAYLOAD: NoorDailyPayload = {
  has_data: true,
  type: "hadith",
  arabic: DEFAULT_FALLBACK_HADITH.arabic,
  arabic_image_url:
    `/api/calligraphy?type=hadith&ref=${encodeURIComponent(`${DEFAULT_FALLBACK_HADITH.collection}:${DEFAULT_FALLBACK_HADITH.number}`)}&script=uthmani&width=1440&size=lg&format=svg`,
  translation: DEFAULT_FALLBACK_HADITH.translation,
  transliteration: null,
  reference: DEFAULT_FALLBACK_HADITH.reference,
  arabic_reference: DEFAULT_FALLBACK_HADITH.arabic_reference,
  grade: DEFAULT_FALLBACK_HADITH.grade,
  source_url: `https://sunnah.com/${DEFAULT_FALLBACK_HADITH.collection}:${DEFAULT_FALLBACK_HADITH.number}`,
  provider_used: "local-fallback",
  date: "2026-12-30",
};

const DAILY_CACHE_TTL_SECONDS = 3 * 60 * 60; // 3 hours
const UPSTREAM_TIMEOUT_MS = 5000;

export function isContentType(value: unknown): value is ContentType {
  return typeof value === "string" && CONTENT_TYPES.some((item) => item.id === value);
}

export function isTranslationCode(value: unknown): value is TranslationCode {
  return typeof value === "string" && TRANSLATIONS.some((item) => item.id === value);
}

export function isScriptStyle(value: unknown): value is ScriptStyle {
  return typeof value === "string" && SCRIPTS.some((item) => item.id === value);
}

export function isFrameStyle(value: unknown): value is FrameStyle {
  return typeof value === "string" && FRAME_STYLES.some((item) => item.id === value);
}

export function isSelectionMode(value: unknown): value is SelectionMode {
  return typeof value === "string" && SELECTION_MODES.some((item) => item.id === value);
}

export function isVerseLength(value: unknown): value is VerseLength {
  return typeof value === "string" && VERSE_LENGTHS.some((item) => item.id === value);
}

export function preferencesFor(installation: Pick<PluginInstallation, "preferences">): UserPreferences {
  const raw = installation.preferences ?? DEFAULT_PREFERENCES;
  return {
    contentType: isContentType(raw.contentType) ? raw.contentType : DEFAULT_PREFERENCES.contentType,
    translation: isTranslationCode(raw.translation) ? raw.translation : DEFAULT_PREFERENCES.translation,
    showTransliteration: Boolean(raw.showTransliteration),
    script: isScriptStyle(raw.script) ? raw.script : DEFAULT_PREFERENCES.script,
    frameStyle: isFrameStyle(raw.frameStyle) ? raw.frameStyle : DEFAULT_PREFERENCES.frameStyle,
    selectionMode: isSelectionMode(raw.selectionMode) ? raw.selectionMode : DEFAULT_PREFERENCES.selectionMode,
    verseLength: isVerseLength(raw.verseLength) ? raw.verseLength : DEFAULT_PREFERENCES.verseLength,
    showQr: raw.showQr !== false,
  };
}

export function localDateKey(nowMs: number, utcOffsetSeconds: number): string {
  const shifted = new Date(nowMs + utcOffsetSeconds * 1000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface DeviceProfile {
  width: number;
  height: number;
  isFrame: boolean;
  isPortrait: boolean;
  tier: "og" | "x" | "frame";
}

export function resolveDeviceProfile(device?: TrmnlMarkupMetadata["device"]): DeviceProfile {
  const width = Number(device?.width) || 800;
  const height = Number(device?.height) || 480;
  const model = (device?.model ?? "").toLowerCase();
  const isFrame = model === "frame" || width >= 2000 || height >= 2000;
  const isPortrait =
    (device?.orientation ?? "").toLowerCase() === "portrait" ||
    (!device?.orientation && width < height);
  const tier: DeviceProfile["tier"] = isFrame ? "frame" : width >= 1400 ? "x" : "og";
  return { width, height, isFrame, isPortrait, tier };
}

export function buildDailyApiUrl(params: {
  apiBaseUrl: string;
  preferences: UserPreferences;
  deviceWidth: number;
  utcOffsetSeconds: number;
}): string {
  const url = new URL(`${params.apiBaseUrl.replace(/\/+$/, "")}/daily`);
  url.searchParams.set("content_type", params.preferences.contentType);
  url.searchParams.set("translation", params.preferences.translation);
  url.searchParams.set("show_transliteration", String(params.preferences.showTransliteration));
  url.searchParams.set("script", params.preferences.script);
  url.searchParams.set("selection_mode", params.preferences.selectionMode);
  url.searchParams.set("verse_length", params.preferences.verseLength);
  url.searchParams.set("width", String(Math.round(params.deviceWidth) || 800));
  url.searchParams.set("tz", String(Math.round(params.utcOffsetSeconds) || 0));
  return url.toString();
}

export async function fetchDailyPassage(params: {
  apiBaseUrl: string;
  preferences: UserPreferences;
  deviceWidth: number;
  utcOffsetSeconds: number;
  store: PluginStore;
  fetchImpl?: typeof fetch;
  nowMs: number;
}): Promise<NoorDailyPayload> {
  const fetchFn = params.fetchImpl ?? fetch;
  const widthBucket = params.deviceWidth >= 2000 ? 2560 : params.deviceWidth >= 1400 ? 1872 : 800;
  const dayKey = localDateKey(params.nowMs, params.utcOffsetSeconds);
  const shouldCache = params.preferences.selectionMode !== "random";
  const cacheKey = [
    dayKey,
    params.preferences.contentType,
    params.preferences.translation,
    params.preferences.showTransliteration ? "1" : "0",
    params.preferences.script,
    params.preferences.selectionMode,
    params.preferences.verseLength,
    String(widthBucket),
  ].join(":");

  if (shouldCache) {
    const cached = await params.store.getCachedDaily(cacheKey);
    if (cached) return cached;
  }

  const apiUrl = buildDailyApiUrl({
    apiBaseUrl: params.apiBaseUrl,
    preferences: params.preferences,
    deviceWidth: widthBucket,
    utcOffsetSeconds: params.utcOffsetSeconds,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const response = await fetchFn(apiUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) {
      return { has_data: false };
    }
    const payload = (await response.json()) as NoorDailyPayload;
    if (shouldCache && payload && payload.has_data !== false) {
      await params.store.setCachedDaily(cacheKey, payload, DAILY_CACHE_TTL_SECONDS);
    }
    return payload;
  } catch {
    return { has_data: false };
  } finally {
    clearTimeout(timeout);
  }
}

export interface CalligraphyUrls {
  full: string;
  halfHorizontal: string;
  halfVertical: string;
  quadrant: string;
}

/**
 * Rewrites the base calligraphy SVG URL (e.g. `https://noor.trmnl.us/api/calligraphy`) with
 * view-, device-tier-, orientation-, and short-verse-specific `width` and `size`
 * query parameters so trimmed HarfBuzz SVGs fill each TRMNL slot cleanly.
 */
export function buildCalligraphyUrls(
  rawUrl: string,
  arabicText: string,
  profile: DeviceProfile,
): CalligraphyUrls {
  const trimmed = rawUrl.trim();
  if (!trimmed || !trimmed.includes("width=")) {
    return {
      full: trimmed,
      halfHorizontal: trimmed,
      halfVertical: trimmed,
      quadrant: trimmed,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      full: trimmed,
      halfHorizontal: trimmed,
      halfVertical: trimmed,
      quadrant: trimmed,
    };
  }

  let fullW: number;
  let hhW: number;
  let hvW: number;
  let quadW: number;
  let fullSize: string;
  let hhSize: string;
  let hvSize: string;
  let quadSize: string;

  if (profile.tier === "frame") {
    if (profile.isPortrait) {
      fullW = 1440;
      hhW = 1800;
      hvW = 1040;
      quadW = 1440;
    } else {
      fullW = 2400;
      hhW = 1800;
      hvW = 1800;
      quadW = 2200;
    }
    fullSize = "3xl";
    hhSize = "2xl";
    hvSize = "2xl";
    quadSize = "2xl";
  } else if (profile.tier === "x") {
    if (profile.isPortrait) {
      fullW = 1440;
      hhW = 1800;
      hvW = 1040;
      quadW = 1440;
    } else {
      fullW = 2200;
      hhW = 1800;
      hvW = 1800;
      quadW = 2200;
    }
    fullSize = "2xl";
    hhSize = "2xl";
    hvSize = "2xl";
    quadSize = "2xl";
  } else {
    if (profile.isPortrait) {
      fullW = 920;
      hhW = 720;
      hvW = 400;
      quadW = 440;
      hhSize = "md";
    } else {
      fullW = 1440;
      hhW = 720;
      hvW = 540;
      quadW = 920;
      hhSize = "sm";
    }
    fullSize = "lg";
    hvSize = "sm";
    quadSize = "sm";
  }

  if (arabicText.length <= 35) {
    const shortSize = profile.tier === "frame" ? "160" : "3xl";
    fullSize = shortSize;
    hhSize = shortSize;
    hvSize = shortSize;
    quadSize = shortSize;
  }

  const withSize = (w: number, size: string) => {
    const copy = new URL(parsed.toString());
    copy.searchParams.set("width", String(w));
    copy.searchParams.set("size", size);
    return copy.toString();
  };

  return {
    full: withSize(fullW, fullSize),
    halfHorizontal: withSize(hhW, hhSize),
    halfVertical: withSize(hvW, hvSize),
    quadrant: withSize(quadW, quadSize),
  };
}
