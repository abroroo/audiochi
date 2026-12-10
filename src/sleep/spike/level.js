// Level accumulator: folds worklet RMS messages into one energy-mean dBFS per sample period.

/** dBFS floor used instead of -Infinity so values stay JSON-safe. */
export const MIN_DBFS = -160;

/** @param {number} amplitude linear 0..1 @returns {number} dBFS, clamped to MIN_DBFS */
export function toDbfs(amplitude) {
  if (!(amplitude > 0)) return MIN_DBFS;
  return Math.max(MIN_DBFS, 20 * Math.log10(amplitude));
}

/** @returns {{ add(msg: { rms: number, peak?: number, n?: number }): void,
 *   take(): { rmsDbfs: number|null, peakDbfs: number|null, frames: number } }} */
export function createLevelAccumulator() {
  let sumSq = 0;
  let count = 0;
  let peak = 0;
  let frames = 0;
  return {
    add({ rms, peak: p = rms, n = 1 }) {
      if (!Number.isFinite(rms)) return;
      sumSq += rms * rms * n;
      count += n;
      peak = Math.max(peak, p);
      frames += 1;
    },
    /** Returns the period's level and resets. Null dBFS means no frames arrived. */
    take() {
      const rms = frames ? Math.sqrt(sumSq / count) : 0;
      const out = frames
        ? { rmsDbfs: round1(toDbfs(rms)), peakDbfs: round1(toDbfs(peak)), frames }
        : { rmsDbfs: null, peakDbfs: null, frames: 0 };
      sumSq = 0;
      count = 0;
      peak = 0;
      frames = 0;
      return out;
    },
  };
}

/** @param {number} x @returns {number} */
function round1(x) {
  return Math.round(x * 10) / 10;
}
