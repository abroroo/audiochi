/**
 * Trends (08 "Trends"): one value per night for a metric, a rolling median with its
 * interquartile band over the last few usable nights, the usual value of the range, and the
 * nights left out (too short always; low coverage unless the person asks to see them).
 * Detection changes (a new config hash) are returned so charts can mark them (08 rule 3).
 */
import { iqr, median } from "./stats";

/** Metrics a trend can show. `quality: false` keeps low-coverage nights (coverage itself). */
export const TREND_METRICS = Object.freeze({
  time: { field: "snoreMinutes", quality: true },
  snore: { field: "snoreMinutesPerHour", quality: true },
  coughs: { field: "coughCount", quality: true },
  talk: { field: "talkMinutes", quality: true },
  coverage: { field: "coveragePct", quality: false },
  who: { field: null, quality: true },
  floor: { field: "noiseFloorDb", quality: true },
});

/** Fewest labelled snores on a night before its Me share is shown (one label is noise). */
export const MIN_WHO_LABELS = 3;

/**
 * Why a night is left out of medians, or null when it counts.
 * @param {{ summary: any }} night
 * @returns {"short"|"poor"|null}
 */
export function leftOut(night) {
  const s = night.summary;
  if (!s || s.short) return "short";
  return s.quality === "poor" ? "poor" : null;
}

/**
 * @param {{ summary: any, who?: { me: number, partner: number } }} night
 * @param {string} metric a TREND_METRICS key
 * @returns {number|null}
 */
export function metricValue(night, metric) {
  const def = TREND_METRICS[metric];
  if (!def || !night.summary) return null;
  if (metric === "who") {
    const me = night.who?.me ?? 0;
    const all = me + (night.who?.partner ?? 0);
    return all >= MIN_WHO_LABELS ? (me * 100) / all : null;
  }
  const v = night.summary[def.field];
  return Number.isFinite(v) ? v : null;
}

/** @returns {{ median: number|null, q1: number|null, q3: number|null, n: number }} */
export function spread(values) {
  return { median: median(values), ...iqr(values), n: values.length };
}

/**
 * @param {any[]} nights { nightOf, summary, who? }, any order
 * @param {{ metric: string, window?: number, includePoor?: boolean, minWindow?: number }} o
 * @returns {{ points: { nightOf: string, value: number|null, out: string|null,
 *   counted: boolean }[], rolling: { nightOf: string, median: number, q1: number,
 *   q3: number, n: number }[], usual: { median: number|null, q1: number|null,
 *   q3: number|null, n: number }, left: { short: number, poor: number },
 *   changes: string[] }}
 */
export function trendSeries(nights, o) {
  const { metric, window = 7, includePoor = false, minWindow = 3 } = o;
  const useQuality = TREND_METRICS[metric]?.quality !== false;
  const sorted = [...nights].sort((a, b) => (a.nightOf < b.nightOf ? -1 : 1));
  const left = { short: 0, poor: 0 };
  const points = sorted.map((n) => {
    const out = leftOut(n);
    const value = out === "short" ? null : metricValue(n, metric);
    if (out) left[out]++;
    const dropped = out === "short" || (out === "poor" && useQuality && !includePoor);
    return { nightOf: n.nightOf, value, out, counted: !dropped && value !== null };
  });
  const counted = points.filter((p) => p.counted);
  const rolling = [];
  counted.forEach((p, i) => {
    const win = counted.slice(Math.max(0, i - window + 1), i + 1).map((x) => x.value);
    if (win.length >= minWindow) rolling.push({ nightOf: p.nightOf, ...spread(win) });
  });
  const changes = [];
  sorted.forEach((n, i) => {
    const prev = sorted[i - 1]?.summary?.configHash;
    const cur = n.summary?.configHash;
    if (i > 0 && prev && cur && prev !== cur) changes.push(n.nightOf);
  });
  return { points, rolling, usual: spread(counted.map((p) => p.value)), left, changes };
}
