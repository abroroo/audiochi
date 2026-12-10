/** @jest-environment node */
import { createLevelMeter } from "./levelMeter";
import { makeConfig } from "../core/config";

describe("levelMeter", () => {
  const config = makeConfig();

  it("returns dBFS clamped to the floor", () => {
    const meter = createLevelMeter({ config });
    expect(meter.push(new Float32Array(100).fill(0.5), 0)).toBeCloseTo(-6.02, 1);
    expect(meter.push(new Float32Array(100), 100)).toBe(config.detect.floor.minDb);
  });

  it("throttles bus updates to ui.levelHz", () => {
    const emit = jest.fn();
    const meter = createLevelMeter({ bus: { emit }, config });
    for (let t = 0; t < 1000; t += 100) meter.push(new Float32Array(10).fill(0.1), t);
    expect(emit).toHaveBeenCalledTimes(4); // 4 Hz: 0, 300, 600, 900 ms
    expect(emit.mock.calls[0][1]).toEqual({ dbfs: expect.any(Number), at: 0 });
    meter.reset();
    meter.push(new Float32Array(10), 950);
    expect(emit).toHaveBeenCalledTimes(5);
  });
});
