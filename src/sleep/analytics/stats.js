/** Small order statistics for reports and trends (08): median, quantiles, a seeded RNG. */

/**
 * @param {number[]} xs
 * @returns {number|null} the median, or null for an empty list
 */
export function median(xs) {
  const v = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = v.length >> 1;
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/** @returns {number} the sum of `fn` over `list` (non-finite values count as 0) */
export function sumBy(list, fn) {
  let s = 0;
  for (const x of list) {
    const v = fn(x);
    if (Number.isFinite(v)) s += v;
  }
  return s;
}

/** @returns {number|null} a / b, or null when b is 0 */
export const ratio = (a, b) => (b > 0 ? a / b : null);

/** Round to `digits` decimals, keeping null. */
export const round = (x, digits = 2) =>
  Number.isFinite(x) ? Math.round(x * 10 ** digits) / 10 ** digits : null;

/**
 * Quantile with linear interpolation between order statistics (R type 7, numpy default).
 * @param {number[]} xs
 * @param {number} q 0–1
 * @returns {number|null} null for an empty list
 */
export function quantile(xs, q) {
  const v = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const pos = (v.length - 1) * Math.min(1, Math.max(0, q));
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return v[lo] + (v[hi] - v[lo]) * (pos - lo);
}

/** @returns {{ q1: number|null, q3: number|null }} the interquartile range ends */
export const iqr = (xs) => ({ q1: quantile(xs, 0.25), q3: quantile(xs, 0.75) });

/**
 * Seeded pseudo-random numbers in [0, 1) (mulberry32): the same seed gives the same sequence,
 * so bootstrap intervals do not jump between renders or tests.
 * @param {number} seed 32-bit integer
 * @returns {() => number}
 */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 32-bit seed from a string (FNV-1a), e.g. a tag id plus a metric name. */
export function seedOf(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
