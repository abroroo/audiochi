/**
 * Decides which windows go to the model. A window is classified when its level stands out from
 * the noise floor (snrDb) and is not absurdly quiet (minDbfs). One quiet window in every
 * sampleQuietEvery is classified anyway, so "nothing happened" is measured, not assumed.
 */

/**
 * Level statistic of the block levels (dBFS) in a window.
 * @param {ArrayLike<number>} levels
 * @param {"p90"|"max"|"mean"} stat
 * @param {Float64Array} [scratch] reused sort buffer (avoids an allocation per window)
 */
export function windowLevel(levels, stat, scratch = new Float64Array(levels.length)) {
  const n = levels.length;
  if (n === 0) return -Infinity;
  if (stat === "max") {
    let m = -Infinity;
    for (let i = 0; i < n; i++) if (levels[i] > m) m = levels[i];
    return m;
  }
  if (stat === "mean") {
    let e = 0;
    for (let i = 0; i < n; i++) e += 10 ** (levels[i] / 10);
    return 10 * Math.log10(e / n);
  }
  // p90: nearest-rank 90th percentile; insertion sort into the scratch (n is ~20)
  for (let i = 0; i < n; i++) {
    const v = levels[i];
    let j = i;
    while (j > 0 && scratch[j - 1] > v) {
      scratch[j] = scratch[j - 1];
      j--;
    }
    scratch[j] = v;
  }
  return scratch[Math.min(n - 1, Math.ceil(0.9 * n) - 1)];
}

/**
 * @param {any} config
 * @returns {{ push(input: { levels: ArrayLike<number>, floorDb: number }):
 *   { classify: boolean, sampled: boolean, snrDb: number, levelDb: number }, reset(): void }}
 */
export function createSnrGate(config) {
  const { snrDb: minSnr, minDbfs, levelStat, sampleQuietEvery } = config.detect.gate;
  let quietRun = 0;
  let scratch = new Float64Array(64);

  return {
    push({ levels, floorDb }) {
      if (scratch.length < levels.length) scratch = new Float64Array(levels.length);
      const levelDb = windowLevel(levels, levelStat, scratch);
      const snrDb = Number.isFinite(floorDb) ? levelDb - floorDb : 0;
      const loud = snrDb >= minSnr && levelDb >= minDbfs;
      if (loud) {
        quietRun = 0;
        return { classify: true, sampled: false, snrDb, levelDb };
      }
      quietRun++;
      const sampled = sampleQuietEvery > 0 && quietRun % sampleQuietEvery === 0;
      return { classify: sampled, sampled, snrDb, levelDb };
    },
    reset() {
      quietRun = 0;
    },
  };
}
