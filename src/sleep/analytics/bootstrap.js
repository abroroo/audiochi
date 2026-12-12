/**
 * Bootstrap interval for a difference between two groups (08 "Tag effects"): resample each
 * group with replacement, take the statistic of each, and read the middle 95 % of the
 * differences. The RNG is injected and seeded, so the interval is the same on every render.
 */
import { median, quantile } from "./stats";

/**
 * @param {number[]} a nights with the tag
 * @param {number[]} b nights without it
 * @param {{ iters: number, rng: () => number, stat?: (xs: number[]) => number|null,
 *   level?: number }} o
 * @returns {{ effect: number|null, lo: number|null, hi: number|null }}
 */
export function bootstrapDiff(a, b, { iters, rng, stat = median, level = 0.95 }) {
  if (!a.length || !b.length) return { effect: null, lo: null, hi: null };
  const effect = stat(a) - stat(b);
  const ra = new Array(a.length);
  const rb = new Array(b.length);
  const diffs = new Array(iters);
  for (let i = 0; i < iters; i++) {
    for (let j = 0; j < a.length; j++) ra[j] = a[Math.floor(rng() * a.length)];
    for (let j = 0; j < b.length; j++) rb[j] = b[Math.floor(rng() * b.length)];
    diffs[i] = stat(ra) - stat(rb);
  }
  const tail = (1 - level) / 2;
  return { effect, lo: quantile(diffs, tail), hi: quantile(diffs, 1 - tail) };
}
