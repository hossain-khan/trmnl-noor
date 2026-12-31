import sharedLiquid from "../views/shared.liquid";
import fullLiquid from "../views/full.liquid";
import halfHorizontalLiquid from "../views/half_horizontal.liquid";
import halfVerticalLiquid from "../views/half_vertical.liquid";
import quadrantLiquid from "../views/quadrant.liquid";
import { buildCalligraphyUrls, preferencesFor, resolveDeviceProfile } from "./data.js";
import type {
  NoorDailyPayload,
  PluginInstallation,
  TrmnlMarkupMetadata,
  TrmnlMarkupResponse,
} from "./trmnl/types.js";

const COMPOSED_VIEWS = {
  markup: `${sharedLiquid}\n${fullLiquid}`,
  markup_half_horizontal: `${sharedLiquid}\n${halfHorizontalLiquid}`,
  markup_half_vertical: `${sharedLiquid}\n${halfVerticalLiquid}`,
  markup_quadrant: `${sharedLiquid}\n${quadrantLiquid}`,
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDisplayDate(rawDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDate.trim());
  if (!match) return rawDate.trim();
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = MONTH_NAMES[monthIdx];
  if (!monthName || Number.isNaN(day)) return rawDate.trim();
  return `${monthName} ${day}, ${year}`;
}

function buildQuadrantTitle(refText: string, resolvedTitle: string): string {
  if (!refText) return resolvedTitle;
  if (refText.length > 20 && refText.includes("•")) {
    const parts = refText.split("•");
    const num = parts[parts.length - 1]?.trim() ?? "";
    const srcWords = (parts[0] ?? "").trim().split(/\s+/);
    const srcLast = srcWords[srcWords.length - 1] ?? "";
    if (srcLast && num) return `${srcLast} • ${num}`;
  }
  return refText;
}

export function buildMarkupResponse(params: {
  pluginName: string;
  installation: PluginInstallation;
  payload: NoorDailyPayload;
  metadata?: TrmnlMarkupMetadata;
}): TrmnlMarkupResponse {
  const prefs = preferencesFor(params.installation);
  const profile = resolveDeviceProfile(params.metadata?.device);
  const payload = params.payload;

  const entryType = (payload.type ?? "quran").toLowerCase();
  const arabicText = (payload.arabic ?? "").trim();
  const rawTranslation = (payload.translation ?? "").trim();
  const translationText = prefs.translation === "none" ? "" : rawTranslation;
  const translitText = (payload.transliteration ?? "").trim();
  const refText = (payload.reference ?? "").trim();
  const arRefText = (payload.arabic_reference ?? "").trim();
  const gradeText = (payload.grade ?? "").trim();
  const linkUrl = (payload.source_url ?? "").trim();

  const arabicLen = arabicText.length;
  const translationLen = translationText.length;
  const showTranslit = prefs.showTransliteration && entryType === "quran" && translitText.length > 0;
  const translitLen = showTranslit ? translitText.length : 0;
  const totalChars = arabicLen + translationLen + translitLen;
  const quadrantChars = arabicLen + translationLen;

  const contentReady =
    payload.has_data !== false && (arabicText.length > 0 || translationText.length > 0);

  const calligraphy = buildCalligraphyUrls(payload.arabic_image_url ?? "", arabicText, profile);

  const modeBadge = entryType === "hadith" ? "HADITH" : "QURAN";
  const fullModeBadge = entryType === "hadith" ? "DAILY HADITH" : "DAILY AYAH";

  const resolvedTitle =
    (params.metadata?.plugin_settings?.instance_name ?? "").trim() || params.pluginName;

  const resolvedInstance = contentReady
    ? payload.date && payload.date.trim()
      ? formatDisplayDate(payload.date)
      : refText
    : "";

  const hvInstanceClass =
    resolvedInstance.length > 10 ? "portrait:hidden lg:portrait:block" : "";

  return {
    ...COMPOSED_VIEWS,
    merge_variables: {
      content_ready: contentReady,
      entry_type: entryType,
      arabic_text: arabicText,
      translation_text: translationText,
      translit_text: translitText,
      ref_text: refText,
      ar_ref_text: arRefText,
      grade_text: gradeText,
      link_url: linkUrl,
      calligraphy_url_full: calligraphy.full,
      calligraphy_url_hh: calligraphy.halfHorizontal,
      calligraphy_url_hv: calligraphy.halfVertical,
      calligraphy_url_quad: calligraphy.quadrant,
      frame_style: prefs.frameStyle,
      show_transliteration: showTranslit,
      show_qr: prefs.showQr,
      is_frame: profile.isFrame,
      arabic_len: arabicLen,
      translation_len: translationLen,
      translit_len: translitLen,
      total_chars: totalChars,
      quadrant_chars: quadrantChars,
      mode_badge: modeBadge,
      full_mode_badge: fullModeBadge,
      resolved_title: resolvedTitle,
      resolved_instance: resolvedInstance,
      hh_instance: contentReady ? arRefText : "",
      hv_instance_class: hvInstanceClass,
      quadrant_title: contentReady ? buildQuadrantTitle(refText, resolvedTitle) : resolvedTitle,
    },
  };
}
