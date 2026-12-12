/**
 * Hour-of-night heatmap (08 "Trends"): one row per night, one column per local hour from
 * `startHour` (21:00) to `endHour` (09:00). A cell is counted snoring in that hour divided by
 * the minutes the phone listened in it, as minutes per listened hour. Hours with too little
 * listening are null, so the chart hatches them instead of showing a false zero.
 */
import { localParts } from "../core/localTime";

const MIN = 60000;
const QUARTER = 15 * MIN;

/** @returns {number[]} local hours of the columns, e.g. [21, 22, …, 8] */
export function heatmapHours(startHour, endHour) {
  const n = (endHour - startHour + 24) % 24 || 24;
  return Array.from({ length: n }, (_, i) => (startHour + i) % 24);
}

/**
 * Local hour of an instant, cached per quarter hour (half-hour zones stay right, and a night
 * needs ~50 Intl calls instead of one per minute).
 */
function hourLookup(tz) {
  const cache = new Map();
  return (ms) => {
    const q = Math.floor(ms / QUARTER);
    if (!cache.has(q)) cache.set(q, localParts(q * QUARTER, tz).h);
    return cache.get(q);
  };
}

/**
 * @param {{ nightOf: string, tz: string, minutes: { t: number, coveredSec: number }[],
 *   snore: { start: number, end: number }[] }} night snore = counted snore events
 * @param {{ startHour: number, endHour: number, minCoveredMin?: number }} o
 * @returns {{ nightOf: string, cells: { hour: number, coveredMin: number,
 *   snoreMin: number, value: number|null }[] }}
 */
export function heatmapRow(night, { startHour, endHour, minCoveredMin = 10 }) {
  const hours = heatmapHours(startHour, endHour);
  const col = new Map(hours.map((h, i) => [h, i]));
  const covered = hours.map(() => 0);
  const snore = hours.map(() => 0);
  const hourOf = hourLookup(night.tz || "UTC");
  for (const m of night.minutes) {
    const i = col.get(hourOf(m.t));
    if (i !== undefined) covered[i] += (m.coveredSec || 0) / 60;
  }
  for (const e of night.snore) {
    const i = col.get(hourOf(e.start));
    if (i !== undefined) snore[i] += Math.max(0, e.end - e.start) / MIN;
  }
  return {
    nightOf: night.nightOf,
    cells: hours.map((hour, i) => ({
      hour,
      coveredMin: Math.round(covered[i] * 10) / 10,
      snoreMin: Math.round(snore[i] * 10) / 10,
      value: covered[i] >= minCoveredMin ? Math.min(60, (snore[i] * 60) / covered[i]) : null,
    })),
  };
}
