/** @jest-environment node */
import { createNoiseFloor } from "./noiseFloor";
import { makeConfig } from "../core/config";

const BLOCKS_PER_MIN = 600;

describe("noiseFloor", () => {
  it("tracks the 20th percentile and reports warm-up", () => {
    const nf = createNoiseFloor(makeConfig());
    let out;
    for (let i = 0; i < 100; i++) out = nf.push(i % 5 === 0 ? -70 : -40); // 20% at -70
    expect(out.floorDb).toBeCloseTo(-69.75, 1);
    expect(out.warm).toBe(false);
    for (let i = 0; i < 600; i++) out = nf.push(-40);
    expect(out.warm).toBe(true);
  });

  it("forgets minutes older than the window", () => {
    const config = makeConfig({ detect: { floor: { windowMin: 2 } } });
    const nf = createNoiseFloor(config);
    for (let i = 0; i < BLOCKS_PER_MIN; i++) nf.push(-80);
    for (let i = 0; i < BLOCKS_PER_MIN; i++) nf.push(-50);
    expect(nf.floor()).toBeCloseTo(-79.75, 1);
    for (let i = 0; i < BLOCKS_PER_MIN + 1; i++) nf.push(-50); // first minute slides out
    expect(nf.floor()).toBeCloseTo(-49.75, 1);
    nf.reset();
    expect(nf.floor()).toBeNaN();
  });
});
