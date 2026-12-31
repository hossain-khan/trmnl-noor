import { describe, expect, it, vi } from "vitest";
import {
  buildCalligraphyUrls,
  buildDailyApiUrl,
  fetchDailyPassage,
  isContentType,
  isFrameStyle,
  isScriptStyle,
  isSelectionMode,
  isTranslationCode,
  isVerseLength,
  localDateKey,
  resolveDeviceProfile,
  SAMPLE_PREVIEW_PAYLOAD,
} from "../../src/core/data.js";
import { MemoryPluginStore } from "../../src/core/store.js";
import { DEFAULT_PREFERENCES } from "../../src/core/trmnl/types.js";

describe("option validators", () => {
  it("accepts known values and rejects invalid ones", () => {
    expect(isContentType("quran")).toBe(true);
    expect(isContentType("hadith")).toBe(true);
    expect(isContentType("both")).toBe(true);
    expect(isContentType("invalid")).toBe(false);

    expect(isTranslationCode("en.sahih")).toBe(true);
    expect(isTranslationCode("none")).toBe(true);
    expect(isTranslationCode("xx.none")).toBe(false);

    expect(isScriptStyle("uthmani")).toBe(true);
    expect(isScriptStyle("indopak")).toBe(true);
    expect(isScriptStyle("kufic")).toBe(false);

    expect(isFrameStyle("andalusian")).toBe(true);
    expect(isFrameStyle("arch")).toBe(true);
    expect(isFrameStyle("geometric_band")).toBe(true);
    expect(isFrameStyle("minimal")).toBe(true);
    expect(isFrameStyle("zelij")).toBe(false);

    expect(isSelectionMode("curated")).toBe(true);
    expect(isSelectionMode("sequential")).toBe(true);
    expect(isSelectionMode("random")).toBe(true);
    expect(isSelectionMode("shuffle")).toBe(false);

    expect(isVerseLength("auto")).toBe(true);
    expect(isVerseLength("concise")).toBe(true);
    expect(isVerseLength("any")).toBe(true);
    expect(isVerseLength("huge")).toBe(false);
  });
});

describe("resolveDeviceProfile", () => {
  it("detects OG, TRMNL X, and Frame tiers with orientation", () => {
    expect(resolveDeviceProfile({ width: 800, height: 480, model: "og_png" })).toEqual({
      width: 800,
      height: 480,
      isFrame: false,
      isPortrait: false,
      tier: "og",
    });

    expect(resolveDeviceProfile({ width: 1872, height: 1404, model: "v2", orientation: "portrait" })).toEqual({
      width: 1872,
      height: 1404,
      isFrame: false,
      isPortrait: true,
      tier: "x",
    });

    expect(resolveDeviceProfile({ width: 2560, height: 1440, model: "frame" })).toEqual({
      width: 2560,
      height: 1440,
      isFrame: true,
      isPortrait: false,
      tier: "frame",
    });
  });
});

describe("buildCalligraphyUrls", () => {
  const baseUrl =
    "https://api.trmnl.us/noor/v1/calligraphy?type=quran&ref=2%3A286&script=uthmani&width=720&size=lg&format=svg";

  it("rewrites widths and sizes per device tier", () => {
    const longArabic = "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا لَهَا مَا كَسَبَتْ";
    const ogUrls = buildCalligraphyUrls(baseUrl, longArabic, resolveDeviceProfile({ width: 800, height: 480 }));
    expect(new URL(ogUrls.full).searchParams.get("width")).toBe("1440");
    expect(new URL(ogUrls.full).searchParams.get("size")).toBe("lg");
    expect(new URL(ogUrls.halfVertical).searchParams.get("width")).toBe("540");
    expect(new URL(ogUrls.halfVertical).searchParams.get("size")).toBe("sm");

    const frameUrls = buildCalligraphyUrls(baseUrl, longArabic, resolveDeviceProfile({ width: 2560, height: 1440, model: "frame" }));
    expect(new URL(frameUrls.full).searchParams.get("width")).toBe("2400");
    expect(new URL(frameUrls.full).searchParams.get("size")).toBe("3xl");
  });

  it("enlarges short passages (<= 35 chars)", () => {
    const shortArabic = "إِنَّ مَعَ الْعُسْرِ يُسْرًا";
    const ogUrls = buildCalligraphyUrls(baseUrl, shortArabic, resolveDeviceProfile({ width: 800, height: 480 }));
    expect(new URL(ogUrls.full).searchParams.get("size")).toBe("3xl");

    const frameUrls = buildCalligraphyUrls(baseUrl, shortArabic, resolveDeviceProfile({ width: 2560, height: 1440, model: "frame" }));
    expect(new URL(frameUrls.full).searchParams.get("size")).toBe("160");
  });

  it("returns original value unchanged when empty or lacking width=", () => {
    const profile = resolveDeviceProfile({ width: 800, height: 480 });
    expect(buildCalligraphyUrls("", "abc", profile).full).toBe("");
    expect(buildCalligraphyUrls("https://example.com/a.svg", "abc", profile).full).toBe(
      "https://example.com/a.svg",
    );
  });
});

describe("buildDailyApiUrl & fetchDailyPassage", () => {
  it("computes local date key respecting utc offset", () => {
    const utcMidnight = Date.parse("2026-12-17T02:00:00Z");
    expect(localDateKey(utcMidnight, 0)).toBe("2026-12-17");
    expect(localDateKey(utcMidnight, -5 * 3600)).toBe("2026-12-16");
  });

  it("builds expected upstream query params", () => {
    const url = new URL(
      buildDailyApiUrl({
        apiBaseUrl: "https://api.trmnl.us/noor/v1/",
        preferences: { ...DEFAULT_PREFERENCES, contentType: "hadith", translation: "bn.bengali" },
        deviceWidth: 1872,
        utcOffsetSeconds: -18000,
      }),
    );
    expect(url.pathname).toBe("/noor/v1/daily");
    expect(url.searchParams.get("content_type")).toBe("hadith");
    expect(url.searchParams.get("translation")).toBe("bn.bengali");
    expect(url.searchParams.get("width")).toBe("1872");
    expect(url.searchParams.get("tz")).toBe("-18000");
  });

  it("caches daily curated responses in the store", async () => {
    const store = new MemoryPluginStore();
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(SAMPLE_PREVIEW_PAYLOAD), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );

    const first = await fetchDailyPassage({
      apiBaseUrl: "https://api.trmnl.us/noor/v1",
      preferences: DEFAULT_PREFERENCES,
      deviceWidth: 800,
      utcOffsetSeconds: 0,
      store,
      fetchImpl,
      nowMs: Date.parse("2026-12-17T12:00:00Z"),
    });
    const second = await fetchDailyPassage({
      apiBaseUrl: "https://api.trmnl.us/noor/v1",
      preferences: DEFAULT_PREFERENCES,
      deviceWidth: 800,
      utcOffsetSeconds: 0,
      store,
      fetchImpl,
      nowMs: Date.parse("2026-12-17T13:00:00Z"),
    });

    expect(first.reference).toBe(SAMPLE_PREVIEW_PAYLOAD.reference);
    expect(second.reference).toBe(SAMPLE_PREVIEW_PAYLOAD.reference);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("returns has_data: false when upstream fails", async () => {
    const store = new MemoryPluginStore();
    const fetchImpl = vi.fn().mockResolvedValue(new Response("error", { status: 503 }));
    const res = await fetchDailyPassage({
      apiBaseUrl: "https://api.trmnl.us/noor/v1",
      preferences: { ...DEFAULT_PREFERENCES, selectionMode: "random" },
      deviceWidth: 800,
      utcOffsetSeconds: 0,
      store,
      fetchImpl,
      nowMs: Date.now(),
    });
    expect(res).toEqual({ has_data: false });
  });
});
