/**
 * Reusable Float32Array buffers. Buffers transferred to the worker (or the worklet) come back
 * with the reply and are returned here, so a night does not allocate one array per window.
 * Misses (pool empty) still work but are counted, so a leak shows up in the stats.
 */

/**
 * @param {{ size: number, count: number }} opts samples per buffer, buffers made up front
 * @returns {{ acquire(): Float32Array, release(buf: Float32Array|ArrayBuffer): boolean,
 *   stats(): { free: number, misses: number, rejected: number } }}
 */
export function createBufferPool({ size, count }) {
  if (!(size > 0) || !(count >= 0)) throw new RangeError("bad pool size");
  /** @type {Float32Array[]} */
  const free = Array.from({ length: count }, () => new Float32Array(size));
  let misses = 0;
  let rejected = 0;

  return {
    acquire() {
      const buf = free.pop();
      if (buf) return buf;
      misses++;
      return new Float32Array(size);
    },
    /**
     * Return a buffer (or its ArrayBuffer after a transfer round trip).
     * Detached or wrong-size buffers are dropped.
     * @returns {boolean} true when the buffer was kept
     */
    release(buf) {
      // Tag checks, not instanceof: buffers can come back from another realm (worker, jest vm).
      const isBuffer = Object.prototype.toString.call(buf) === "[object ArrayBuffer]";
      const arr = isBuffer ? new Float32Array(buf) : buf;
      const isF32 = Object.prototype.toString.call(arr) === "[object Float32Array]";
      if (!isF32 || arr.length !== size || free.length >= count) {
        rejected++;
        return false;
      }
      free.push(arr);
      return true;
    },
    stats: () => ({ free: free.length, misses, rejected }),
  };
}
