/**
 * Fixed-bin level histogram (dB). Percentiles in O(bins) with no sorting and no allocation,
 * and histograms can be added and subtracted, which is how the rolling noise floor slides.
 */

/**
 * @param {{ minDb: number, maxDb: number, binDb: number }} opts
 * @returns {{ bins: Uint32Array, add(db: number): void, addAll(h: any): void,
 *   subtract(h: any): void, clear(): void, count(): number, quantile(p: number): number }}
 */
export function createHistogram({ minDb, maxDb, binDb }) {
  if (!(maxDb > minDb) || !(binDb > 0)) throw new RangeError("bad histogram range");
  const n = Math.ceil((maxDb - minDb) / binDb) + 1;
  const bins = new Uint32Array(n);
  let total = 0;

  const binOf = (db) => {
    if (!(db > minDb)) return 0; // also catches NaN and -Infinity
    const i = Math.floor((db - minDb) / binDb);
    return i >= n ? n - 1 : i;
  };

  return {
    bins,
    add(db) {
      bins[binOf(db)]++;
      total++;
    },
    addAll(h) {
      for (let i = 0; i < n; i++) bins[i] += h.bins[i];
      total += h.count();
    },
    subtract(h) {
      for (let i = 0; i < n; i++) bins[i] -= Math.min(bins[i], h.bins[i]);
      total = Math.max(0, total - h.count());
    },
    clear() {
      bins.fill(0);
      total = 0;
    },
    count: () => total,
    /**
     * Level at percentile p (0–100): the centre of the bin holding that rank.
     * @returns {number} NaN when empty
     */
    quantile(p) {
      if (total === 0) return NaN;
      const rank = Math.max(1, Math.ceil((p / 100) * total));
      let seen = 0;
      for (let i = 0; i < n; i++) {
        seen += bins[i];
        if (seen >= rank) return minDb + (i + 0.5) * binDb;
      }
      return maxDb;
    },
  };
}
