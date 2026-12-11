/** @jest-environment node */
import { peaks } from "./peaks";

describe("peaks", () => {
  it("loudest sample per slice, scaled so the loudest slice is 1", () => {
    const s = Int16Array.from([0, 100, -200, 50, 0, 0, 400, -800]);
    expect(peaks(s, 4)).toEqual([0.125, 0.25, 0, 1]);
  });

  it("silence and empty input give zeros of the right length", () => {
    expect(peaks(new Int16Array(10), 3)).toEqual([0, 0, 0]);
    expect(peaks(new Int16Array(0), 5)).toEqual([0, 0, 0, 0, 0]);
  });

  it("more bars than samples still fills every bar in range", () => {
    const out = peaks(Int16Array.from([1000, -500]), 6);
    expect(out).toHaveLength(6);
    expect(Math.max(...out)).toBe(1);
    expect(out.every((x) => x >= 0 && x <= 1)).toBe(true);
  });
});
