/** @jest-environment node */
import { createOnsetDetector, createOnsetLog } from "./onsets";
import { makeConfig } from "../core/config";

describe("onset detector", () => {
  it("fires once per burst and re-arms after the level falls", () => {
    const d = createOnsetDetector(makeConfig());
    const floor = -60;
    const seq = [-60, -50, -45, -50, -60, -60, -50, -59, -50];
    const out = seq.map((l, i) => d.push(l, floor, i * 500));
    expect(out.filter((x) => x !== null)).toEqual([500, 3000, 4000]);
    expect(d.push(-20, NaN, 9000)).toBeNull();
    d.reset();
  });

  it("respects the minimum interval", () => {
    const d = createOnsetDetector(makeConfig());
    expect(d.push(-40, -60, 0)).toBe(0);
    d.push(-60, -60, 100);
    expect(d.push(-40, -60, 200)).toBeNull();
  });
});

describe("onset log", () => {
  it("returns onsets in a range and forgets old ones", () => {
    const log = createOnsetLog(3);
    [1, 2, 3, 4].forEach((t) => log.add(t));
    expect(log.between(0, 10)).toEqual([2, 3, 4]);
    expect(log.between(3, 3)).toEqual([3]);
    log.reset();
    expect(log.between(0, 10)).toEqual([]);
  });
});
