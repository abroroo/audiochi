/** @jest-environment node */
import { leftOut, metricValue, trendSeries } from "./trends";

const night = (d, snore, extra = {}) => ({
  nightOf: `2026-11-${String(d).padStart(2, "0")}`,
  summary: {
    snoreMinutesPerHour: snore,
    coughCount: 2,
    talkMinutes: 1,
    coveragePct: 95,
    noiseFloorDb: -50,
    quality: "good",
    short: false,
    configHash: "a",
    ...extra,
  },
});

describe("trendSeries", () => {
  it("rolls a median and IQR over the last 7 counted nights", () => {
    const nights = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => night(d, d));
    const t = trendSeries(nights, { metric: "snore" });
    expect(t.rolling.map((r) => r.nightOf.slice(-2))).toEqual(
      ["03", "04", "05", "06", "07", "08", "09"], // needs 3 nights before a line starts
    );
    expect(t.rolling[0]).toMatchObject({ median: 2, n: 3 });
    expect(t.rolling.at(-1)).toMatchObject({ median: 6, q1: 4.5, q3: 7.5, n: 7 });
    expect(t.usual).toMatchObject({ median: 5, q1: 3, q3: 7, n: 9 });
  });

  it("leaves out short nights always and poor nights unless asked, and says how many", () => {
    const nights = [
      night(1, 1),
      night(2, 9, { quality: "poor", coveragePct: 50 }),
      night(3, 3),
      night(4, null, { short: true }),
      night(5, 5),
    ];
    const t = trendSeries(nights, { metric: "snore" });
    expect(t.left).toEqual({ short: 1, poor: 1 });
    expect(t.points.map((p) => p.counted)).toEqual([true, false, true, false, true]);
    expect(t.points[1]).toMatchObject({ value: 9, out: "poor" }); // still drawn, hollow
    expect(t.usual.median).toBe(3);
    const all = trendSeries(nights, { metric: "snore", includePoor: true });
    expect(all.usual).toMatchObject({ median: 4, n: 4 });
    // coverage is what makes a night poor, so its chart keeps poor nights
    expect(trendSeries(nights, { metric: "coverage" }).usual.n).toBe(4);
  });

  it("marks detection changes and sorts nights by date", () => {
    const t = trendSeries([night(3, 1, { configHash: "b" }), night(1, 1), night(2, 1)], {
      metric: "snore",
    });
    expect(t.points.map((p) => p.nightOf.slice(-1))).toEqual(["1", "2", "3"]);
    expect(t.changes).toEqual(["2026-11-03"]);
  });

  it("reads the Me share only with enough labelled snores", () => {
    expect(metricValue({ ...night(1, 1), who: { me: 3, partner: 1 } }, "who")).toBe(75);
    expect(metricValue({ ...night(1, 1), who: { me: 1, partner: 1 } }, "who")).toBeNull();
    expect(metricValue({ summary: null }, "snore")).toBeNull();
    expect(leftOut({ summary: null })).toBe("short");
  });
});
