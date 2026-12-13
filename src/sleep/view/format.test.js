/** @jest-environment node */
import * as f from "./format";

describe("format", () => {
  it("formats durations, elapsed time, clock, dates and numbers", () => {
    expect(f.fmtDuration(7.5 * 3600000)).toBe("7 h 30 m");
    expect(f.fmtDuration(45 * 60000)).toBe("45 m");
    expect(f.fmtDuration(null)).toBe(f.DASH);
    expect(f.fmtSpan(45_400)).toBe("45 s");
    expect(f.fmtSpan(12 * 60000 + 30_000)).toBe("12 m 30 s");
    expect(f.fmtSpan(8 * 60000)).toBe("8 m");
    expect(f.fmtSpan(72 * 60000 + 20_000)).toBe("1 h 12 m");
    expect(f.fmtSpan(0)).toBe("0 s");
    expect(f.fmtSpan(undefined)).toBe(f.DASH);
    expect(f.fmtElapsed(6 * 3600000 + 5 * 60000 + 9000)).toBe("6:05:09");
    expect(f.fmtClock(Date.UTC(2026, 11, 11, 2, 12), "Europe/Berlin")).toBe("03:12");
    expect(f.fmtNight("2026-12-10")).toBe("Thu 10 Dec");
    expect(f.fmtNum(2.149, 1)).toBe("2.1");
    expect(f.fmtNum(null)).toBe(f.DASH);
    expect(f.fmtPct(91.6)).toBe("92 %");
    expect(f.fmtMb(0.04)).toBe("0.04 MB");
    expect(f.fmtMb(2100)).toBe("2.1 GB");
    expect(f.parseNightId("2026-12-10")).toBe("2026-12-10");
    expect(f.parseNightId("../x")).toBeNull();
  });
});
