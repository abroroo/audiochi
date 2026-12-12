/** @jest-environment node */
import { bootstrapDiff } from "./bootstrap";
import { seededRandom } from "./stats";

describe("bootstrapDiff", () => {
  const a = [5, 6, 7, 6, 5, 7, 6];
  const b = [2, 3, 2, 3, 2, 3, 2, 3];

  it("finds a clear difference of medians with an interval around it", () => {
    const r = bootstrapDiff(a, b, { iters: 2000, rng: seededRandom(1) });
    expect(r.effect).toBe(3.5);
    expect(r.lo).toBeGreaterThan(0);
    expect(r.lo).toBeLessThanOrEqual(r.effect);
    expect(r.hi).toBeGreaterThanOrEqual(r.effect);
  });

  it("crosses zero when the groups overlap", () => {
    const r = bootstrapDiff([1, 4, 2, 5, 3], [2, 5, 1, 4, 3], {
      iters: 2000,
      rng: seededRandom(2),
    });
    expect(r.lo).toBeLessThan(0);
    expect(r.hi).toBeGreaterThan(0);
  });

  it("is deterministic for a seed and empty-safe", () => {
    const run = () => bootstrapDiff(a, b, { iters: 500, rng: seededRandom(9) });
    expect(run()).toEqual(run());
    expect(bootstrapDiff([], b, { iters: 10, rng: seededRandom(1) })).toEqual({
      effect: null,
      lo: null,
      hi: null,
    });
  });
});
