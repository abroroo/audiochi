/** @jest-environment node */
import { tagEffects } from "./tagEffects";

const summary = (snore, quality = "good") => ({
  snoreMinutesPerHour: snore,
  quality,
  short: false,
  coveragePct: 95,
});
const nights = [
  ...[5, 6, 7, 6, 5, 7].map((v) => ({ summary: summary(v), tags: ["tag_alcohol"] })),
  ...[2, 3, 2, 3, 2, 3, 2].map((v) => ({ summary: summary(v), tags: [] })),
  { summary: summary(2), tags: ["tag_congestion", "tag_alcohol"] },
  { summary: summary(50, "poor"), tags: ["tag_alcohol"] }, // left out
];
const tags = [
  { id: "tag_alcohol", name: "Alcohol" },
  { id: "tag_congestion", name: "Congestion" },
  { id: "tag_unused", name: "Unused" },
];
const opts = { metric: "snore", minPerArm: 5, iters: 1000 };

describe("tagEffects", () => {
  it("compares nights with and without a tag and gates small arms", () => {
    const [alcohol, congestion] = tagEffects(nights, tags, opts);
    expect(alcohol).toMatchObject({ tagId: "tag_alcohol", nWith: 7, nWithout: 7, gated: false });
    expect(alcohol.effect).toBe(4); // median 6 (with the congestion night) − median 2
    expect(alcohol.clear).toBe(true);
    expect(congestion).toMatchObject({ nWith: 1, gated: true, effect: null, clear: false });
  });

  it("drops unused tags, orders by use, caps the list and is stable", () => {
    const rows = tagEffects(nights, tags, opts);
    expect(rows.map((r) => r.tagId)).toEqual(["tag_alcohol", "tag_congestion"]);
    expect(tagEffects(nights, tags, { ...opts, maxTags: 1 })).toHaveLength(1);
    expect(tagEffects(nights, [...tags].reverse(), opts)).toEqual(rows);
  });
});
