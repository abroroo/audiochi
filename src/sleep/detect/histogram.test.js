/** @jest-environment node */
import { createHistogram } from "./histogram";

describe("histogram", () => {
  const range = { minDb: -140, maxDb: 0, binDb: 0.5 };

  it("finds percentiles to bin precision", () => {
    const h = createHistogram(range);
    for (let i = 1; i <= 100; i++) h.add(-100 + i * 0.5); // -99.5 .. -50
    expect(h.count()).toBe(100);
    expect(h.quantile(20)).toBeCloseTo(-90, 0);
    expect(h.quantile(100)).toBeCloseTo(-49.75, 1);
    expect(h.quantile(0)).toBeCloseTo(-99.25, 1);
  });

  it("clamps out-of-range and non-finite levels to the edge bins", () => {
    const h = createHistogram(range);
    h.add(-Infinity);
    h.add(NaN);
    h.add(20);
    expect(h.bins[0]).toBe(2);
    expect(h.bins[h.bins.length - 1]).toBe(1);
  });

  it("adds and subtracts histograms", () => {
    const a = createHistogram(range);
    const b = createHistogram(range);
    a.add(-60);
    b.add(-60);
    b.add(-30);
    a.addAll(b);
    expect(a.count()).toBe(3);
    a.subtract(b);
    expect(a.count()).toBe(1);
    a.subtract(b); // never negative
    expect(a.count()).toBe(0);
    expect(Math.min(...a.bins)).toBe(0);
    expect(a.quantile(50)).toBeNaN();
  });

  it("rejects a bad range", () => {
    expect(() => createHistogram({ minDb: 0, maxDb: 0, binDb: 1 })).toThrow(RangeError);
  });
});
