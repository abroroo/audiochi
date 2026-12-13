/** @jest-environment node */
import { makeConfig } from "../core/config";
import { monthBounds, rangeOf, shiftMonth, trendsView } from "./trends";
import { trendChart } from "./trendChart";
import { trendSeries } from "../analytics/trends";
import { monthGrid } from "./monthGrid";
import { heatmapView, heatAlpha, HEAT_CAP } from "./heatmapView";
import { effectsView } from "./effectsView";
import { axisRange, niceCeil } from "./trendMetrics";
import { tagError, tagRows } from "./tagsManager";
import { tiles } from "./tiles";
import { shiftNight } from "./records";

const config = makeConfig({ trends: { bootstrapIters: 300 } });
const END = "2026-12-12";
const summary = (snore, quality = "good", extra = {}) => ({
  snoreMinutesPerHour: snore,
  coughCount: 1,
  talkMinutes: 0.5,
  coveragePct: quality === "poor" ? 60 : 95,
  noiseFloorDb: -52,
  quality,
  short: false,
  configHash: "a",
  ...extra,
});
/** 20 nights over 25 days: alcohol on 6, two poor nights. */
const nights = Array.from({ length: 25 }, (_, i) => i)
  .filter((i) => i % 5 !== 2)
  .map((i) => ({
    nightOf: shiftNight(END, i - 24),
    summary: summary(
      i % 3 === 0 ? 6 + (i % 2) : 2 + (i % 4) * 0.5,
      i === 4 || i === 9 ? "poor" : "good",
    ),
    tags: i % 3 === 0 ? ["tag_alcohol"] : i === 1 ? ["tag_congestion"] : [],
    who: { me: 0, partner: 0 },
  }));
const tags = [
  { id: "tag_alcohol", name: "Alcohol" },
  { id: "tag_congestion", name: "Congestion" },
];
const range = rangeOf({ range: "30", endNightOf: END });
const input = { nights, heat: [], tags, config, range, metric: "snore", includePoor: false };

describe("trends view", () => {
  it("works out ranges, months and the heatmap's 60-night cap", () => {
    expect(range).toMatchObject({ from: "2026-11-13", to: END, label: "Last 30 days" });
    expect(rangeOf({ range: "90", endNightOf: END }).heatFrom).toBe("2026-10-14");
    expect(rangeOf({ range: "month", month: "2026-02", endNightOf: END })).toMatchObject({
      from: "2026-02-01",
      to: "2026-02-28",
      label: "February 2026",
    });
    expect(monthBounds("2028-02").to).toBe("2028-02-29");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("asks for more nights below the minimum and offers a wider range", () => {
    const v = trendsView({
      ...input,
      nights: nights.slice(-2),
      range: rangeOf({ range: "7", endNightOf: END }),
    });
    expect(v).toMatchObject({ state: "tooLittleData", have: 2, need: 3 });
    expect(v.wider.map((r) => r.key)).toEqual(["30"]);
    const short = [{ nightOf: END, summary: summary(1, "good", { short: true }) }];
    expect(trendsView({ ...input, nights: short }).have).toBe(0);
  });

  it("is ready with low-quality and gated-tag notes, a summary and a table", () => {
    const v = trendsView(input);
    expect(v.state).toBe("ready");
    expect(v.lowQuality).toBe(true);
    expect(v.poorText).toMatch(/^2 nights listened under 80 %: drawn hollow and left out/);
    expect(v.summary).toMatch(/^Snoring rate: usual [\d.]+ min\/h over 18 nights \(middle half/);
    expect(v.tagGated).toBe(true);
    expect(v.effects.rows.map((r) => [r.name, r.gated])).toEqual([
      ["Alcohol", false],
      ["Congestion", true],
    ]);
    expect(v.table.find((r) => r.note === "low coverage")).toBeTruthy();
    expect(trendsView({ ...input, includePoor: true }).poorText).toMatch(/counted, as you asked/);
    expect(trendsView({ ...input, metric: "coverage" }).lowQuality).toBe(false);
    expect(trendsView({ ...input, metric: "nope" }).metric).toBe("time");
  });

  it("draws one slot per day with gaps, hollow dots and broken rolling lines", () => {
    const s = trendSeries(nights, { metric: "snore" });
    const c = trendChart(s, { metric: "snore", from: range.from, to: range.to });
    expect(c.strip).toHaveLength(30);
    expect(c.strip.filter((d) => d.state === "none").length).toBe(30 - 20);
    expect(c.points.filter((p) => p.hollow)).toHaveLength(2);
    expect(c.yTicks.map((t) => t.label)).toEqual(["0", "5", "10"]);
    expect(c.paths.length).toBeGreaterThanOrEqual(1);
    expect(c.paths[0].band.endsWith("Z")).toBe(true);
    for (const p of c.points) expect(p.cx).toBeGreaterThan(c.plot.left);
    const gap = trendSeries([...nights.slice(0, 10), ...nights.slice(-5)], { metric: "snore" });
    const c2 = trendChart(gap, { metric: "snore", from: range.from, to: range.to });
    expect(c2.paths.length).toBe(2); // the rolling line breaks over the long gap
  });

  it("keeps honest axes: fixed for shares, from zero for counts, around dB for the floor", () => {
    expect(niceCeil(3.2)).toBe(5);
    expect(niceCeil(0)).toBe(1);
    expect(axisRange("who", [10])).toEqual([0, 100]);
    expect(axisRange("snore", [3.2, null])).toEqual([0, 5]);
    expect(axisRange("floor", [-53, -41])).toEqual([-60, -40]);
  });

  it("builds a heatmap with empty rows for missing days and a fixed scale", () => {
    const cells = (v) => [21, 22, 23].map((hour) => ({ hour, value: v }));
    const heat = [
      { nightOf: "2026-12-10", cells: cells(0) },
      { nightOf: "2026-12-12", cells: [{ hour: 21, value: null }, ...cells(30).slice(1)] },
    ];
    const cfg = makeConfig({ trends: { heatmapStartHour: 21, heatmapEndHour: 0 } });
    const h = heatmapView(heat, { from: "2026-12-10", to: END, config: cfg });
    expect(h.rows.map((r) => r.recorded)).toEqual([true, false, true]);
    expect(h.rows[2].cells[0]).toMatchObject({ hatched: true, alpha: 0 });
    expect(h.rows[2].cells[1].alpha).toBe(1);
    expect(heatAlpha(0)).toBe(0.07);
    expect(heatAlpha(HEAT_CAP * 3)).toBe(1);
    expect(h.summary).toMatch(/most common between 22:00 and 23:00/);
    expect(h.hours.map((x) => x.label)).toEqual(["21", "", ""]);
  });

  it("words tag effects without overclaiming", () => {
    const fx = [
      {
        tagId: "a",
        name: "Alcohol",
        nWith: 6,
        nWithout: 11,
        gated: false,
        effect: 1.8,
        lo: 0.4,
        hi: 3.1,
        clear: true,
      },
      {
        tagId: "b",
        name: "Exercise",
        nWith: 5,
        nWithout: 12,
        gated: false,
        effect: -0.2,
        lo: -1,
        hi: 0.7,
        clear: false,
      },
      {
        tagId: "c",
        name: "Tape",
        nWith: 2,
        nWithout: 15,
        gated: true,
        effect: null,
        lo: null,
        hi: null,
        clear: false,
      },
    ];
    const v = effectsView(fx, { metric: "snore", minPerArm: 5 });
    expect(v.rows[0]).toMatchObject({
      text: "+1.8 min/h snoring rate",
      sub: "95 % range +0.4 to +3.1 · 6 with, 11 without",
    });
    expect(v.rows[1].text).toBe("No clear difference");
    expect(v.rows[2]).toMatchObject({
      gated: true,
      text: "Needs more nights",
      sub: "2 with, 15 without; 5 of each needed",
    });
    expect(v.axis).toMatchObject({ left: "−5", right: "+5" });
    expect(v.rows[0].bar.lo).toBeGreaterThan(50);
    expect(v.note).toMatch(/Associated, not proven/);
    expect(effectsView(fx.slice(2), { metric: "snore", minPerArm: 5 }).axis).toBeNull();
  });
});

describe("month grid", () => {
  it("lays out a Monday-first month with states and links", () => {
    const g = monthGrid(nights, { month: "2026-12", metric: "snore", endNightOf: END });
    expect(g.weeks[0].slice(0, 1)).toEqual([{ key: "lead0", blank: true }]); // 1 Dec 2026 is a Tuesday
    const flat = g.weeks.flat().filter((c) => !c.blank);
    expect(flat).toHaveLength(31);
    expect(flat.find((c) => c.day === 13).state).toBe("future");
    const rec = flat.find((c) => c.href);
    expect(rec.label).toMatch(/^\w{3} \d+ Dec: /);
    expect(g.weeks.every((w) => w.length === 7)).toBe(true);
  });
});

describe("tags manager and tiles", () => {
  it("splits tags and words errors", () => {
    const r = tagRows([
      { id: "b", name: "Beer", archived: true },
      { id: "a", name: "Alcohol", kind: "factor" },
      { id: "s", name: "Strip", kind: "remedy" },
    ]);
    expect(r.active.map((t) => t.name)).toEqual(["Alcohol", "Strip"]);
    expect(r.archived.map((t) => t.id)).toEqual(["b"]);
    expect(tagError({ code: "tagInvalid", detail: "duplicate" })).toMatch(/already exists/);
    expect(tagError(new Error("disk"))).toBe("Could not save the tag: disk");
  });

  it("adds the usual value to the report tiles when there is one", () => {
    const s = { ...summary(2.14), loudSnorePct: 40, snoreEpisodes: 3 };
    const usual = {
      nights: 7,
      snoreMinutes: 25.5,
      snoreMinutesPerHour: 3.44,
      loudSnorePct: 35,
      coughCount: 1,
      talkMinutes: 0.75,
    };
    const t = Object.fromEntries(tiles(s, usual).map((x) => [x.key, x.usual]));
    expect(t).toEqual({
      snoreTime: "usual 25 m 30 s",
      snore: "usual 3.4",
      loud: "usual 35 %",
      coughs: "usual 1",
      talk: "usual 45 s",
      coverage: undefined,
    });
    expect(tiles(s).every((x) => !x.usual)).toBe(true);
  });
});
