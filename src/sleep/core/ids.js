/**
 * Time-sortable ids ("ses_", "evt_", "gap_", "clp_", "epi_"). Sorting ids as strings sorts by
 * creation time, which keeps IndexedDB keys in night order without a separate index.
 */

export const ID_PREFIXES = Object.freeze({
  session: "ses",
  event: "evt",
  gap: "gap",
  clip: "clp",
  episode: "epi",
});

const TIME_WIDTH = 9; // base36 ms covers dates until the year 5188
const COUNTER_WIDTH = 4;
const RANDOM_WIDTH = 4;

/**
 * @param {{ clock: { now(): number }, random?: () => number }} deps
 * @returns {{ next(prefix: string): string }}
 */
export function createIds({ clock, random = Math.random }) {
  let lastMs = -1;
  let counter = 0;
  return {
    next(prefix) {
      const ms = Math.max(0, Math.floor(clock.now()));
      counter = ms === lastMs ? counter + 1 : 0;
      lastMs = ms;
      const time = ms.toString(36).padStart(TIME_WIDTH, "0");
      const count = (counter % 36 ** COUNTER_WIDTH).toString(36).padStart(COUNTER_WIDTH, "0");
      const rand = Math.floor(random() * 36 ** RANDOM_WIDTH)
        .toString(36)
        .padStart(RANDOM_WIDTH, "0");
      return `${prefix}_${time}${count}${rand}`;
    },
  };
}

/**
 * Creation time encoded in an id.
 * @param {string} id
 * @returns {number} epoch ms, or NaN when the id is malformed
 */
export function idTime(id) {
  const body = id.split("_")[1];
  if (!body || body.length < TIME_WIDTH) return NaN;
  return parseInt(body.slice(0, TIME_WIDTH), 36);
}
