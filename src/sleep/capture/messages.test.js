/** @jest-environment node */
import { createBlockReader, blockSamplesOf } from "./messages";
import { createFakeClock } from "../core/clock";
import { makeConfig } from "../core/config";

const config = makeConfig();
const block = (seq) => ({ type: "block", pcm: new Float32Array(1600), rms: 0, peak: 0, seq });

describe("blockReader", () => {
  it("stamps blocks with audio time anchored to the first block", () => {
    const clock = createFakeClock({ now: 10_000 });
    const r = createBlockReader({ config, clock });
    expect(r.read(block(0)).at).toBe(10_000);
    clock.advance(130); // late delivery does not move the stamp
    expect(r.read(block(1)).at).toBe(10_100);
    expect(blockSamplesOf(config)).toBe(1600);
  });

  it("counts dropped blocks and advances audio time over them", () => {
    const clock = createFakeClock({ now: 0 });
    const r = createBlockReader({ config, clock });
    r.read(block(0));
    const b = r.read(block(3));
    expect(b.dropped).toBe(2);
    expect(b.at).toBe(300);
    expect(r.stats().blocksDropped).toBe(2);
  });

  it("re-anchors when audio time drifts from wall time, and on reset", () => {
    const clock = createFakeClock({ now: 0 });
    const r = createBlockReader({ config, clock });
    r.read(block(0));
    clock.jumpWall(60_000);
    expect(r.read(block(1)).at).toBe(60_000);
    expect(r.stats().reanchors).toBe(1);
    r.reset();
    expect(r.read(block(0)).at).toBe(60_000);
  });

  it("rejects malformed messages", () => {
    const r = createBlockReader({ config, clock: createFakeClock() });
    expect(() => r.read({ type: "x" })).toThrow(/bad worklet/);
    expect(() => r.read({ ...block(0), pcm: new Float32Array(3) })).toThrow();
    expect(() => r.read(null)).toThrow();
  });
});
