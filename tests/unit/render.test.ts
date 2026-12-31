import { describe, expect, it } from "vitest";
import { SAMPLE_PREVIEW_PAYLOAD } from "../../src/core/data.js";
import { buildMarkupResponse } from "../../src/core/render.js";
import { DEFAULT_PREFERENCES, type PluginInstallation } from "../../src/core/trmnl/types.js";

function makeInstallation(overrides: Partial<PluginInstallation["preferences"]> = {}): PluginInstallation {
  return {
    accessToken: "tok-1",
    userUuid: "uuid-1",
    pluginSettingId: 42,
    timeZoneIana: "UTC",
    utcOffset: 0,
    preferences: { ...DEFAULT_PREFERENCES, ...overrides },
    installedAt: "2026-12-17T00:00:00Z",
    updatedAt: "2026-12-17T00:00:00Z",
    lastSeenAt: "2026-12-17T00:00:00Z",
  };
}

describe("buildMarkupResponse", () => {
  it("returns all 4 required 3P layout keys and resolved merge_variables", () => {
    const res = buildMarkupResponse({
      pluginName: "Noor: Quran & Hadith",
      installation: makeInstallation({ frameStyle: "arch", showTransliteration: true, showQr: true }),
      payload: SAMPLE_PREVIEW_PAYLOAD,
      metadata: {
        device: { width: 800, height: 480, model: "og_png", orientation: "landscape" },
        plugin_settings: { instance_name: "Morning Noor" },
      },
    });

    expect(res.markup).toContain('<div class="layout');
    expect(res.markup_half_horizontal).toContain('<div class="layout');
    expect(res.markup_half_vertical).toContain('<div class="layout');
    expect(res.markup_quadrant).toContain('<div class="layout');

    const mv = res.merge_variables;
    expect(mv.content_ready).toBe(true);
    expect(mv.frame_style).toBe("arch");
    expect(mv.show_transliteration).toBe(true);
    expect(mv.show_qr).toBe(true);
    expect(mv.resolved_title).toBe("Morning Noor");
    expect(mv.resolved_instance).toBe("Dec 30, 2026");
    expect(mv.full_mode_badge).toBe("DAILY AYAH");
    expect(mv.is_frame).toBe(false);
    expect(typeof mv.calligraphy_url_full).toBe("string");
  });

  it("omits translation when Arabic-only mode is selected", () => {
    const res = buildMarkupResponse({
      pluginName: "Noor: Quran & Hadith",
      installation: makeInstallation({ translation: "none" }),
      payload: SAMPLE_PREVIEW_PAYLOAD,
    });
    expect(res.merge_variables.translation_text).toBe("");
    expect(res.merge_variables.translation_len).toBe(0);
    expect(res.merge_variables.content_ready).toBe(true);
  });

  it("marks content_ready false when upstream reports has_data: false", () => {
    const res = buildMarkupResponse({
      pluginName: "Noor: Quran & Hadith",
      installation: makeInstallation(),
      payload: { has_data: false },
    });
    expect(res.merge_variables.content_ready).toBe(false);
    expect(res.merge_variables.resolved_instance).toBe("");
  });
});
