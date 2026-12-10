/**
 * Breath-level onsets from block levels: a rise of detect.onset.riseDb over the noise floor,
 * re-armed after the level falls below fallDb. A 2-s model window cannot separate snores that
 * are 3 s apart (overlapping windows merge them into one event), so snore periodicity and
 * episode grouping use these 100 ms onsets inside snore events instead of event onsets.
 */

/**
 * @param {any} config
 * @returns {{ push(levelDb: number, floorDb: number, at: number): number|null, reset(): void }}
 */
export function createOnsetDetector(config) {
  const { riseDb, fallDb, minIntervalSec } = config.detect.onset;
  const minGap = minIntervalSec * 1000;
  let armed = true;
  let last = -Infinity;

  return {
    /** @returns {number|null} onset time (ms) when this block starts a burst */
    push(levelDb, floorDb, at) {
      if (!Number.isFinite(floorDb)) return null;
      const snr = levelDb - floorDb;
      if (snr < fallDb) {
        armed = true;
        return null;
      }
      if (armed && snr >= riseDb && at - last >= minGap) {
        armed = false;
        last = at;
        return at;
      }
      return null;
    },
    reset() {
      armed = true;
      last = -Infinity;
    },
  };
}

/**
 * Fixed-capacity store of recent onset times, queried by time range.
 * @param {number} capacity
 */
export function createOnsetLog(capacity) {
  const times = new Float64Array(capacity);
  let n = 0;
  return {
    add(t) {
      times[n % capacity] = t;
      n++;
    },
    /** @returns {number[]} onsets in [from, to], oldest first */
    between(from, to) {
      const out = [];
      for (let i = Math.max(0, n - capacity); i < n; i++) {
        const t = times[i % capacity];
        if (t >= from && t <= to) out.push(t);
      }
      return out;
    },
    reset() {
      n = 0;
    },
  };
}
