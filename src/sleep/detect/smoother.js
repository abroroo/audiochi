/**
 * Per-class running median over the last detect.smooth.size window scores. Removes one-window
 * blips; quiet (gated) windows are pushed as zeros so events end when the sound stops.
 * Reuses its output object and buffers: no allocation per window.
 */

/**
 * @param {any} config
 * @param {string[]} classes
 * @returns {{ push(scores: Record<string, number>): Record<string, number>, reset(): void }}
 */
export function createSmoother(config, classes) {
  const size = config.detect.smooth.size;
  const rings = Object.fromEntries(classes.map((c) => [c, new Float64Array(size)]));
  const scratch = new Float64Array(size);
  const out = Object.fromEntries(classes.map((c) => [c, 0]));
  let filled = 0;
  let pos = 0;

  function median(ring, n) {
    for (let i = 0; i < n; i++) {
      const v = ring[i];
      let j = i;
      while (j > 0 && scratch[j - 1] > v) {
        scratch[j] = scratch[j - 1];
        j--;
      }
      scratch[j] = v;
    }
    return n % 2 ? scratch[(n - 1) / 2] : (scratch[n / 2 - 1] + scratch[n / 2]) / 2;
  }

  return {
    push(scores) {
      for (const c of classes) rings[c][pos] = scores[c] || 0;
      pos = (pos + 1) % size;
      if (filled < size) filled++;
      for (const c of classes) out[c] = median(rings[c], filled);
      return out;
    },
    reset() {
      for (const c of classes) rings[c].fill(0);
      filled = pos = 0;
    },
  };
}
