import type { PluginStore } from "../store.js";
import type { NoorDailyPayload, UserPreferences } from "../trmnl/types.js";
import { resolveLocalDate } from "./date.js";
import { fetchHadithWithFailover, selectHadithRef } from "./hadith.js";
import { resolveAllowedTiers } from "./length.js";
import { fetchQuranAyahWithFailover, selectAyahRef } from "./quran.js";

const DAILY_CACHE_TTL_SECONDS = 3 * 60 * 60; // 3 hours
const USER_AGENT = "trmnl-noor/2.0 (+https://noor.trmnl.us)";

function buildLocalCalligraphyUrl(options: {
  origin: string;
  type: "quran" | "hadith";
  ref: string;
  script: "uthmani" | "indopak";
  width?: number;
  lengthTier: "short" | "medium" | "long";
}): string {
  const deviceW = options.width;
  const targetWidth =
    deviceW !== undefined ? Math.min(2000, Math.max(320, deviceW - 60)) : 720;

  let size: string;
  if (deviceW !== undefined && deviceW >= 2000) {
    size = options.lengthTier === "short" ? "3xl" : options.lengthTier === "medium" ? "2xl" : "xl";
  } else if (deviceW !== undefined && deviceW >= 1400) {
    size = options.lengthTier === "short" ? "2xl" : options.lengthTier === "medium" ? "xl" : "lg";
  } else {
    size = options.lengthTier === "short" ? "lg" : options.lengthTier === "medium" ? "md" : "sm";
  }

  const params = new URLSearchParams({
    type: options.type,
    ref: options.ref,
    script: options.script,
    width: String(targetWidth),
    size,
    format: "svg",
  });
  return `${options.origin.replace(/\/+$/, "")}/api/calligraphy?${params.toString()}`;
}

/**
 * Resolves the daily or random Quran Ayah / Sahih Hadith in-process with
 * 3-tier upstream failover, screen-aware length filtering, and KV caching.
 */
export async function resolveDailyPassage(params: {
  origin: string;
  preferences: UserPreferences;
  deviceWidth: number;
  utcOffsetSeconds: number;
  store: PluginStore;
  nowMs: number;
}): Promise<NoorDailyPayload> {
  const { origin, preferences, deviceWidth, utcOffsetSeconds, store, nowMs } = params;
  const localDate = resolveLocalDate(String(utcOffsetSeconds), new Date(nowMs));
  const isRandom = preferences.selectionMode === "random";

  const resolvedType: "quran" | "hadith" =
    preferences.contentType === "both"
      ? isRandom
        ? Math.random() < 0.5
          ? "quran"
          : "hadith"
        : localDate.dayIndex % 2 === 0
          ? "quran"
          : "hadith"
      : preferences.contentType;

  const { allowedTiers, tierBucket } = resolveAllowedTiers({
    verseLength: preferences.verseLength,
    layout: "full",
    width: deviceWidth,
    showTransliteration: resolvedType === "quran" ? preferences.showTransliteration : false,
    translation: resolvedType === "quran" ? preferences.translation : "en",
  });

  const widthBucket =
    deviceWidth >= 2000 ? 2560 : deviceWidth >= 1400 ? 1872 : 800;

  const cacheKey = [
    "v2",
    localDate.isoDate,
    resolvedType,
    resolvedType === "quran" ? preferences.translation : "en",
    preferences.showTransliteration ? "1" : "0",
    preferences.script,
    preferences.selectionMode,
    preferences.verseLength,
    String(widthBucket),
    tierBucket,
  ].join(":");

  if (!isRandom) {
    const cached = await store.getCachedDaily(cacheKey);
    if (cached) return cached;
  }

  let payload: NoorDailyPayload;

  if (resolvedType === "hadith") {
    const ref = selectHadithRef({
      dayIndex: localDate.dayIndex,
      selectionMode: preferences.selectionMode,
      allowedTiers,
      tierBucket,
    });
    const hadith = await fetchHadithWithFailover({
      ref,
      dayIndex: localDate.dayIndex,
      allowedTiers,
      userAgent: USER_AGENT,
    });
    payload = {
      has_data: true,
      type: "hadith",
      arabic: hadith.arabic,
      arabic_image_url: buildLocalCalligraphyUrl({
        origin,
        type: "hadith",
        ref: hadith.ref,
        script: preferences.script,
        width: widthBucket,
        lengthTier: hadith.length_tier,
      }),
      translation: hadith.translation,
      transliteration: null,
      reference: hadith.reference,
      arabic_reference: hadith.arabic_reference,
      grade: hadith.grade,
      source_url: hadith.source_url,
      provider_used: hadith.provider_used,
      date: localDate.isoDate,
    };
  } else {
    const ref = selectAyahRef({
      dayIndex: localDate.dayIndex,
      selectionMode: preferences.selectionMode,
      allowedTiers,
      tierBucket,
    });
    const ayah = await fetchQuranAyahWithFailover({
      ref,
      dayIndex: localDate.dayIndex,
      translation: preferences.translation,
      showTransliteration: preferences.showTransliteration,
      allowedTiers,
      userAgent: USER_AGENT,
    });
    payload = {
      has_data: true,
      type: "quran",
      arabic: ayah.arabic,
      arabic_image_url: buildLocalCalligraphyUrl({
        origin,
        type: "quran",
        ref: ayah.ref,
        script: preferences.script,
        width: widthBucket,
        lengthTier: ayah.length_tier,
      }),
      translation: ayah.translation,
      transliteration: ayah.transliteration,
      reference: ayah.reference,
      arabic_reference: ayah.arabic_reference,
      grade: null,
      source_url: ayah.source_url,
      provider_used: ayah.provider_used,
      date: localDate.isoDate,
    };
  }

  if (!isRandom) {
    await store.setCachedDaily(cacheKey, payload, DAILY_CACHE_TTL_SECONDS);
  }

  return payload;
}
