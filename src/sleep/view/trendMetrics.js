/**
 * Trend metrics as shown (07 "Trends"): label, unit, decimals, and a fixed axis for shares.
 * The values themselves come from analytics/trends.js.
 */
import { fmtNum } from "./format";

export const METRIC_VIEW = Object.freeze({
  time: { label: "Snoring", unit: "min", digits: 0 },
  snore: { label: "Snoring rate", unit: "min/h", digits: 1 },
  coughs: { label: "Coughs", unit: "a night", digits: 0 },
  talk: { label: "Talking", unit: "min", digits: 1 },
  coverage: { label: "Listened", unit: "%", digits: 0, fixed: [0, 100] },
  who: { label: "Who snored", unit: "% you", digits: 0, fixed: [0, 100] },
  floor: { label: "Noise floor", unit: "dBFS", digits: 0 },
});

export const METRIC_KEYS = Object.freeze(Object.keys(METRIC_VIEW));

/** Metrics a tag effect can be shown for (counts and minutes, not shares or the room). */
export const EFFECT_METRICS = Object.freeze(["time", "snore", "coughs", "talk"]);

/** "2.4 min/h" */
export const metricText = (key, v) => {
  const m = METRIC_VIEW[key];
  return `${fmtNum(v, m.digits)} ${m.unit}`;
};

/** A "nice" axis end at or above x: 1, 2, 2.5, 5 × 10^k. */
export function niceCeil(x) {
  if (!(x > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(x));
  return [1, 2, 2.5, 5, 10].map((k) => k * p).find((v) => v >= x - 1e-9);
}

/**
 * Axis range for values (nulls ignored): fixed for shares, from 0 for counts, and around the
 * data for the noise floor (dBFS is negative).
 * @returns {[number, number]}
 */
export function axisRange(key, values) {
  const m = METRIC_VIEW[key];
  if (m.fixed) return m.fixed;
  const v = values.filter(Number.isFinite);
  if (key === "floor") {
    if (!v.length) return [-80, -20];
    const lo = Math.floor(Math.min(...v) / 10) * 10;
    const hi = Math.ceil(Math.max(...v) / 10) * 10;
    return [lo, hi > lo ? hi : lo + 10];
  }
  return [0, niceCeil(Math.max(0, ...v))];
}
