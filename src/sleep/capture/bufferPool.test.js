/** @jest-environment node */
import { createBufferPool } from "./bufferPool";

describe("bufferPool", () => {
  it("reuses released buffers and counts misses", () => {
    const pool = createBufferPool({ size: 4, count: 1 });
    const a = pool.acquire();
    const b = pool.acquire();
    expect(pool.stats().misses).toBe(1);
    expect(pool.release(a)).toBe(true);
    expect(pool.acquire()).toBe(a);
    expect(b).toHaveLength(4);
  });

  it("accepts an ArrayBuffer returned from a transfer", () => {
    const pool = createBufferPool({ size: 4, count: 1 });
    const a = pool.acquire();
    expect(pool.release(a.buffer)).toBe(true);
    expect(pool.acquire()).toHaveLength(4);
  });

  it("rejects wrong sizes, detached buffers and overflow", () => {
    const pool = createBufferPool({ size: 4, count: 1 });
    expect(pool.release(new Float32Array(3))).toBe(false);
    expect(pool.release(new Float32Array(4))).toBe(false); // already full
    expect(pool.release(new ArrayBuffer(0))).toBe(false);
    expect(pool.stats().rejected).toBe(3);
  });
});
