/** @jest-environment node */
import { createRingBuffer } from "./ringBuffer";

const seq = (from, n) => Float32Array.from({ length: n }, (_, i) => from + i);

describe("ringBuffer", () => {
  it("reads the newest samples across the wrap point", () => {
    const ring = createRingBuffer({ capacity: 5 });
    ring.write(seq(0, 4));
    ring.write(seq(4, 3)); // holds 2..6
    const out = new Float32Array(4);
    expect(ring.read(out, 4)).toBe(4);
    expect(Array.from(out)).toEqual([3, 4, 5, 6]);
    expect(ring.written()).toBe(7);
    expect(ring.oldest()).toBe(2);
  });

  it("readAt returns 0 for ranges that left or have not reached the ring", () => {
    const ring = createRingBuffer({ capacity: 4 });
    ring.write(seq(0, 10));
    const out = new Float32Array(4);
    expect(ring.readAt(out, 5, 2)).toBe(0);
    expect(ring.readAt(out, 8, 3)).toBe(0);
    expect(ring.readAt(out, 6, 4)).toBe(4);
    expect(Array.from(out)).toEqual([6, 7, 8, 9]);
  });

  it("keeps only the tail of a write larger than the ring", () => {
    const ring = createRingBuffer({ capacity: 3 });
    ring.write(seq(0, 8));
    const out = new Float32Array(3);
    ring.read(out, 3);
    expect(Array.from(out)).toEqual([5, 6, 7]);
  });

  it("converts floats to clamped Int16", () => {
    const ring = createRingBuffer({ type: Int16Array, capacity: 4 });
    ring.write(Float32Array.from([0.5, -2, 2, -0.5]));
    const out = new Int16Array(4);
    ring.read(out, 4);
    expect(Array.from(out)).toEqual([16384, -32768, 32767, -16383]);
  });

  it("can read into a plain array and resets", () => {
    const ring = createRingBuffer({ capacity: 3 });
    ring.write(seq(1, 3));
    const out = [0, 0];
    ring.read(out, 2);
    expect(out).toEqual([2, 3]);
    ring.reset();
    expect(ring.written()).toBe(0);
    expect(ring.read(out, 1)).toBe(0);
  });

  it("rejects bad capacities", () => {
    expect(() => createRingBuffer({ capacity: 0 })).toThrow(RangeError);
    expect(() => createRingBuffer({ capacity: 1.5 })).toThrow(RangeError);
  });
});
