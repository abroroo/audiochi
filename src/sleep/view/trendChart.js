/**
 * Trend chart geometry (07 "Trends", 08 honesty rules): one x slot per calendar day, so days
 * without a recording stay visible as gaps; nightly dots (hollow when left out); the rolling
 * median line over its interquartile band, broken where nights are missing; marks where
 * detection changed; and a day strip under the axis (filled, hollow, nothing).
 */
import { axisRange, METRIC_VIEW } from "./trendMetrics";
import { fmtNum } from "./format";
import { shiftNight } from "./records";

export const CHART = Object.freeze({ W: 320, H: 150, L: 30, R: 6, T: 8, B: 30 });
const MAX_GAP_DAYS = 4; // a longer gap breaks the rolling line
const DAY = 86400000;
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

const dayIndex = (from, nightOf) =>
  Math.round((Date.parse(`${nightOf}T00:00Z`) - Date.parse(`${from}T00:00Z`)) / DAY);
/** "2026-12-03" → "3 Dec" */
export const shortDate = (n) => `${Number(n.slice(8))} ${MONTHS[Number(n.slice(5, 7)) - 1]}`;

/**
 * @param {any} series analytics trendSeries()
 * @param {{ metric: string, from: string, to: string }} o
 */
export function trendChart(series, { metric, from, to }) {
  const { W, H, L, R, T, B } = CHART;
  const days = dayIndex(from, to) + 1;
  const slot = (W - L - R) / days;
  const x = (nightOf) => L + (dayIndex(from, nightOf) + 0.5) * slot;
  const values = [...series.points.map((p) => p.value), ...series.rolling.map((r) => r.q3)];
  const [lo, hi] = axisRange(metric, values);
  const y = (v) => T + (H - T - B) * (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo));
  // whole numbers stay whole; a half-way tick like 2.5 keeps its decimal (never rounded to 3)
  const yTicks = [lo, (lo + hi) / 2, hi].map((v) => ({
    y: y(v),
    label: fmtNum(v, Number.isInteger(v) ? 0 : 1),
  }));
  const xTicks = [from, shiftNight(from, Math.floor((days - 1) / 2)), to].map((n) => ({
    x: x(n),
    label: shortDate(n),
  }));
  const points = series.points
    .filter((p) => p.value !== null)
    .map((p) => ({ key: p.nightOf, cx: x(p.nightOf), cy: y(p.value), hollow: !p.counted }));
  const segments = [];
  series.rolling.forEach((r, i) => {
    const prev = series.rolling[i - 1];
    if (!prev || dayIndex(prev.nightOf, r.nightOf) > MAX_GAP_DAYS) segments.push([]);
    segments.at(-1).push({ x: x(r.nightOf), m: y(r.median), q1: y(r.q1), q3: y(r.q3) });
  });
  const f = (n) => n.toFixed(1);
  const paths = segments.map((s, i) => ({
    key: String(i),
    line: s.map((p, j) => `${j ? "L" : "M"}${f(p.x)},${f(p.m)}`).join(""),
    band:
      s.map((p, j) => `${j ? "L" : "M"}${f(p.x)},${f(p.q3)}`).join("") +
      [...s]
        .reverse()
        .map((p) => `L${f(p.x)},${f(p.q1)}`)
        .join("") +
      "Z",
  }));
  const byNight = new Map(series.points.map((p) => [p.nightOf, p]));
  const strip = Array.from({ length: days }, (_, i) => {
    const n = shiftNight(from, i);
    const p = byNight.get(n);
    return { key: n, x: x(n), state: !p ? "none" : p.counted ? "counted" : "left" };
  });
  return {
    W,
    H,
    plot: { left: L, right: W - R, top: T, bottom: H - B },
    slot,
    unit: METRIC_VIEW[metric].unit,
    yTicks,
    xTicks,
    points,
    paths,
    strip,
    changes: series.changes.map((n) => ({ key: n, x: x(n) - slot / 2 })),
  };
}
