/** Small order statistics for reports (08). M4 adds quantiles and a seeded RNG here. */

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
