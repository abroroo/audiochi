/**
 * Fixed-size TypedArray ring with an absolute write counter. No allocation per block: callers
 * read into their own buffers. Used for the model ring (Float32) and the clip ring (Int16).
 */

/**
 * @param {{ type?: Float32ArrayConstructor|Int16ArrayConstructor, capacity: number }} opts
 *   Int16 rings convert float input in [-1, 1] to 16-bit PCM on write.
 * @returns {{ capacity: number, write(src: Float32Array): void,
 *   read(into: ArrayLike<number>, n: number): number,
 *   readAt(into: ArrayLike<number>, start: number, n: number): number,
 *   written(): number, oldest(): number, reset(): void }}
 */
export function createRingBuffer({ type = Float32Array, capacity }) {
  if (!(capacity > 0) || !Number.isInteger(capacity)) {
    throw new RangeError(`ring capacity must be a positive integer, got ${capacity}`);
  }
  const data = new type(capacity);
  const toInt16 = type === Int16Array;
  let total = 0; // samples ever written

  /** Copy src[from, from + len) to data[at, ...), converting to Int16 when needed. */
  function copyIn(src, from, at, len) {
    if (!toInt16) {
      data.set(src.subarray(from, from + len), at);
      return;
    }
    for (let k = 0; k < len; k++) {
      const v = src[from + k];
      if (v >= 1) data[at + k] = 32767;
      else if (v <= -1) data[at + k] = -32768;
      else {
        // Math.round(v * 32767) as floor(y + 0.5), without a Math call in this hot loop
        // (~50× faster under Jest's vm contexts; same result everywhere)
        const y = v * 32767 + 0.5;
        const t = y | 0;
        data[at + k] = t > y ? t - 1 : t;
      }
    }
  }

  /** @param {Float32Array} src */
  function write(src) {
    const n = src.length;
    let i = n > capacity ? n - capacity : 0; // only the newest `capacity` samples matter
    let pos = (total + i) % capacity;
    while (i < n) {
      const len = Math.min(n - i, capacity - pos); // up to the end of the ring, then wrap
      copyIn(src, i, pos, len);
      i += len;
      pos = (pos + len) % capacity;
    }
    total += n;
  }

  /** Oldest absolute sample index still held. */
  const oldest = () => Math.max(0, total - capacity);

  /**
   * Copy samples [start, start + n) (absolute indices) into `into`.
   * @returns {number} samples copied (0 when the range is no longer or not yet in the ring)
   */
  function readAt(into, start, n) {
    if (n > capacity || start < oldest() || start + n > total || n > into.length) return 0;
    let pos = start % capacity;
    const first = Math.min(n, capacity - pos);
    if (ArrayBuffer.isView(into) && into.constructor === data.constructor) {
      into.set(data.subarray(pos, pos + first), 0);
      if (first < n) into.set(data.subarray(0, n - first), first);
    } else {
      for (let i = 0; i < n; i++) {
        into[i] = data[pos];
        pos = pos + 1 === capacity ? 0 : pos + 1;
      }
    }
    return n;
  }

  return {
    capacity,
    write,
    /** Copy the newest `n` samples into `into`. */
    read: (into, n) => readAt(into, total - n, n),
    readAt,
    written: () => total,
    oldest,
    reset() {
      total = 0;
    },
  };
}
