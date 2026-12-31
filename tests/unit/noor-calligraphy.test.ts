import { describe, expect, it } from "vitest";
import {
  clampCalligraphyWidth,
  renderArabicCalligraphySvg,
  resolveCalligraphyFontSize,
} from "../../src/core/noor/calligraphy.js";

describe("localized HarfBuzz calligraphy renderer", () => {
  it("clamps width and resolves font size presets safely", () => {
    expect(clampCalligraphyWidth("100")).toBe(240);
    expect(clampCalligraphyWidth("5000")).toBe(2400);
    expect(clampCalligraphyWidth("1440")).toBe(1440);
    expect(clampCalligraphyWidth(undefined)).toBe(720);

    expect(resolveCalligraphyFontSize("sm").fontSizePx).toBe(28);
    expect(resolveCalligraphyFontSize("3xl").fontSizePx).toBe(104);
    expect(resolveCalligraphyFontSize("160").fontSizePx).toBe(160);
    expect(resolveCalligraphyFontSize("invalid").fontSizePx).toBe(44);
  });

  it("renders crisp Uthmani (Amiri Bold) SVG calligraphy", async () => {
    const svg = await renderArabicCalligraphySvg({
      text: "إِنَّ مَعَ ٱلْعُسْرِ يُسْرًۭا",
      script: "uthmani",
      width: 720,
      fontSizePx: 44,
      trim: true,
      ariaLabel: "Ash-Sharh • 94:6",
    });
    expect(svg).toContain("<svg");
    expect(svg).toContain('viewBox="');
    expect(svg).toContain("<path");
    expect(svg).toContain("Ash-Sharh • 94:6");
  });

  it("renders crisp IndoPak (Noto Naskh Arabic) SVG calligraphy", async () => {
    const svg = await renderArabicCalligraphySvg({
      text: "إِنَّ مَعَ ٱلْعُسْرِ يُسْرًۭا",
      script: "indopak",
      width: 720,
      fontSizePx: 44,
      trim: true,
      ariaLabel: "Ash-Sharh • 94:6",
    });
    expect(svg).toContain("<svg");
    expect(svg).toContain("<path");
  });
});
