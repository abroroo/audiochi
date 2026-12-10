import { createLevelAccumulator, MIN_DBFS, toDbfs } from "./level";

describe("toDbfs", () => {
  it("maps full scale to 0 and half to about -6", () => {
    expect(toDbfs(1)).toBe(0);
    expect(toDbfs(0.5)).toBeCloseTo(-6.02, 2);
  });
  it("clamps silence and junk to the floor", () => {
    expect(toDbfs(0)).toBe(MIN_DBFS);
    expect(toDbfs(NaN)).toBe(MIN_DBFS);
    expect(toDbfs(1e-12)).toBe(MIN_DBFS);
  });
});

describe("createLevelAccumulator", () => {
  it("returns nulls when no frames arrived", () => {
    expect(createLevelAccumulator().take()).toEqual({ rmsDbfs: null, peakDbfs: null, frames: 0 });
  });
  it("energy-averages frames weighted by length and resets after take", () => {
    const acc = createLevelAccumulator();
    acc.add({ rms: 0.1, peak: 0.3, n: 100 });
    acc.add({ rms: 0.1, peak: 0.2, n: 100 });
    acc.add({ rms: NaN, n: 100 });
    const level = acc.take();
    expect(level.frames).toBe(2);
    expect(level.rmsDbfs).toBe(-20);
    expect(level.peakDbfs).toBeCloseTo(-10.5, 1);
    expect(acc.take().frames).toBe(0);
  });
});
