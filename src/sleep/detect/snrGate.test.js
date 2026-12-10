/** @jest-environment node */
import { createSnrGate, windowLevel } from "./snrGate";
import { makeConfig } from "../core/config";

const levels = (...v) => Float64Array.from(v);

describe("windowLevel", () => {
  it("computes p90, max and energy mean", () => {
    const l = Float64Array.from({ length: 20 }, (_, i) => -80 + i);
    expect(windowLevel(l, "p90")).toBe(-63);
    expect(windowLevel(l, "max")).toBe(-61);
    expect(windowLevel(levels(-20, -20), "mean")).toBeCloseTo(-20, 6);
    expect(windowLevel(levels(), "p90")).toBe(-Infinity);
  });
});

describe("snrGate", () => {
  it("classifies loud windows and samples one quiet window in N", () => {
    const gate = createSnrGate(makeConfig({ detect: { gate: { sampleQuietEvery: 3 } } }));
    expect(gate.push({ levels: levels(-50, -40), floorDb: -60 })).toMatchObject({
      classify: true,
      sampled: false,
      snrDb: 20,
    });
    const quiet = [1, 2, 3, 4, 5, 6].map(() => gate.push({ levels: levels(-60), floorDb: -60 }));
    expect(quiet.map((q) => q.classify)).toEqual([false, false, true, false, false, true]);
    expect(quiet[2].sampled).toBe(true);
  });

  it("does not classify windows below minDbfs even with high SNR", () => {
    const gate = createSnrGate(makeConfig({ detect: { gate: { sampleQuietEvery: 0 } } }));
    expect(gate.push({ levels: levels(-90), floorDb: -120 }).classify).toBe(false);
  });

  it("treats an unknown floor as zero SNR", () => {
    const gate = createSnrGate(makeConfig());
    expect(gate.push({ levels: levels(-20), floorDb: NaN }).snrDb).toBe(0);
    gate.reset();
  });
});
