/** @jest-environment node */
import { createSmoother } from "./smoother";
import { makeConfig } from "../core/config";

describe("smoother", () => {
  it("is a running median per class that removes one-window blips", () => {
    const s = createSmoother(makeConfig(), ["snore", "cough"]);
    const out = [0, 1, 0, 0, 1, 1, 0].map((v) => s.push({ snore: v, cough: 1 - v }).snore);
    expect(out).toEqual([0, 0.5, 0, 0, 0, 1, 1]);
    s.reset();
    expect(s.push({ snore: 0.4 }).snore).toBeCloseTo(0.4);
    expect(s.push({}).cough).toBe(0);
  });

  it("supports larger odd sizes", () => {
    const s = createSmoother(makeConfig({ detect: { smooth: { size: 5 } } }), ["a"]);
    const out = [5, 1, 4, 2, 3].map((a) => s.push({ a }).a);
    expect(out[4]).toBe(3);
  });
});
