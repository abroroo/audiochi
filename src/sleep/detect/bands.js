/**
 * Loudness band of an event from its peak SNR over the noise floor (events.bandsSnrDb).
 * Relative to the room, not absolute dB: phone microphones are not calibrated.
 */

export const BANDS = Object.freeze(["quiet", "light", "loud", "veryLoud"]);

/**
 * @param {number} snrDb
 * @param {number[]} edges ascending band edges, e.g. [10, 20, 30]
 * @returns {"quiet"|"light"|"loud"|"veryLoud"}
 */
export function bandOf(snrDb, edges) {
  let i = 0;
  while (i < edges.length && snrDb >= edges[i]) i++;
  return BANDS[Math.min(i, BANDS.length - 1)];
}

/** @returns {Record<string, number>} a zeroed per-band counter */
export function emptyBands() {
  return { quiet: 0, light: 0, loud: 0, veryLoud: 0 };
}
