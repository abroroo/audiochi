/**
 * Waveform bars for the share card (D32): the loudest sample in each of `n` equal slices,
 * scaled so the loudest slice is 1. Silence gives all zeros; fewer samples than bars is fine.
 */

/**
 * @param {ArrayLike<number>} samples Int16 or float samples
 * @param {number} n number of bars
 * @returns {number[]} n values in 0..1
 */
export function peaks(samples, n) {
  const bars = Math.max(1, Math.floor(n));
  const out = new Array(bars).fill(0);
  const len = samples.length;
  if (!len) return out;
  for (let b = 0; b < bars; b++) {
    const from = Math.floor((b * len) / bars);
    const to = Math.max(from + 1, Math.floor(((b + 1) * len) / bars));
    let max = 0;
    for (let i = from; i < to && i < len; i++) max = Math.max(max, Math.abs(samples[i]));
    out[b] = max;
  }
  const top = Math.max(...out);
  return top > 0 ? out.map((x) => x / top) : out;
}
