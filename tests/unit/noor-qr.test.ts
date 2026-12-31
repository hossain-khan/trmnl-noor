import { describe, expect, it } from "vitest";
import { generateOneBitQrSvg, isAllowedQrUrl } from "../../src/core/noor/qr";

describe("isAllowedQrUrl", () => {
  it("allows HTTPS URLs on quran.com and sunnah.com", () => {
    expect(isAllowedQrUrl("https://quran.com/2/153")).toBe(true);
    expect(isAllowedQrUrl("https://www.quran.com/94/6")).toBe(true);
    expect(isAllowedQrUrl("https://sunnah.com/nawawi40:33")).toBe(true);
    expect(isAllowedQrUrl("https://www.sunnah.com/bukhari:1")).toBe(true);
    expect(isAllowedQrUrl("  https://QURAN.COM/1/1  ")).toBe(true);
  });

  it("rejects non-HTTPS, lookalike hosts, malformed, empty, and overly long URLs", () => {
    expect(isAllowedQrUrl(undefined)).toBe(false);
    expect(isAllowedQrUrl("")).toBe(false);
    expect(isAllowedQrUrl("   ")).toBe(false);
    expect(isAllowedQrUrl("not-a-url")).toBe(false);
    expect(isAllowedQrUrl("http://quran.com/2/153")).toBe(false);
    expect(isAllowedQrUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedQrUrl("https://evil.example/x")).toBe(false);
    expect(isAllowedQrUrl("https://quran.com.evil.example/2/153")).toBe(false);
    expect(isAllowedQrUrl("https://evilquran.com/2/153")).toBe(false);
    expect(isAllowedQrUrl(`https://quran.com/${"a".repeat(250)}`)).toBe(false);
  });
});

describe("generateOneBitQrSvg", () => {
  it("renders a crisp 1-bit SVG with quiet zone and valid viewBox", () => {
    const svg = generateOneBitQrSvg("https://quran.com/2/153");
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg).toContain('fill="#ffffff"');
    expect(svg).toContain('fill="#000000"');
    expect(svg).toContain("<path d=\"M");
    expect(svg).toContain("</svg>");

    const viewBox = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
    expect(viewBox).not.toBeNull();
    expect(viewBox![1]).toBe(viewBox![2]);
    expect(Number(viewBox![1])).toBeGreaterThan(21);
  });
});
