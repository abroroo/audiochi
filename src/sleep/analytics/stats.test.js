/** @jest-environment node */
import { iqr, median, quantile, seededRandom, seedOf } from "./stats";

describe("stats", () => {
  it("interpolates quantiles like numpy and ignores non-numbers", () => {
    expect(quantile([1, 2, 3, 4], 0.25)).toBeCloseTo(1.75);
    expect(quantile([4, 1, 3, 2, null, NaN], 0.75)).toBeCloseTo(3.25);
    expect(quantile([5], 0.9)).toBe(5);
    expect(quantile([], 0.5)).toBeNull();
    expect(quantile([1, 2, 3], 0.5)).toBe(median([1, 2, 3]));
    expect(iqr([1, 2, 3, 4, 5])).toEqual({ q1: 2, q3: 4 });
  });

  it("gives the same random sequence for the same seed, a different one otherwise", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    const xs = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(xs);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(seededRandom(43)()).not.toBe(xs[0]);
    expect(seedOf("tag_alcohol:snore")).toBe(seedOf("tag_alcohol:snore"));
    expect(seedOf("a")).not.toBe(seedOf("b"));
  });

  it("spreads a seeded sequence evenly", () => {
    const r = seededRandom(7);
    const xs = Array.from({ length: 10000 }, r);
    expect(median(xs)).toBeGreaterThan(0.47);
    expect(median(xs)).toBeLessThan(0.53);
  });
});
