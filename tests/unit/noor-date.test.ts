import { describe, expect, it } from "vitest";
import { pickDaily, resolveLocalDate } from "../../src/core/noor/date.js";

describe("noor date helpers", () => {
  it("resolves UTC offset seconds into local calendar date", () => {
    const now = new Date("2026-12-31T02:00:00Z");
    expect(resolveLocalDate("0", now).isoDate).toBe("2026-12-31");
    expect(resolveLocalDate("-18000", now).isoDate).toBe("2026-12-30");
  });

  it("resolves IANA timezone names", () => {
    const now = new Date("2026-12-31T02:00:00Z");
    expect(resolveLocalDate("America/Toronto", now).isoDate).toBe("2026-12-30");
  });

  it("pickDaily never repeats on consecutive days", () => {
    const items = ["a", "b", "c", "d", "e"];
    for (let day = 0; day < 20; day++) {
      expect(pickDaily(items, day, "test")).not.toBe(pickDaily(items, day + 1, "test"));
    }
  });
});
