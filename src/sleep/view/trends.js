/**
 * Trends page model (07 "Trends"): the range, its state (tooLittleData or ready, with the
 * lowQuality and tagGated notes), the chart with its text summary and table, the heatmap and
 * the tag effects. Pure: the hook passes the nights, heatmap rows, tags and the choices.
 */
import { trendSeries } from "../analytics/trends";
import { tagEffects } from "../analytics/tagEffects";
import { trendChart, shortDate } from "./trendChart";
import { EFFECT_METRICS, METRIC_KEYS, METRIC_VIEW, metricText } from "./trendMetrics";
import { heatmapView } from "./heatmapView";
import { effectsView } from "./effectsView";
import { fmtNight } from "./format";
import { shiftNight } from "./records";

export const RANGES = Object.freeze([
  { key: "7", label: "7 days", days: 7 },
  { key: "30", label: "30 days", days: 30 },
  { key: "90", label: "90 days", days: 90 },
  { key: "month", label: "Month", days: null },
]);
export const HEATMAP_MAX_NIGHTS = 60;
const MONTHS =
  "January February March April May June July August September October November December";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "2026-12" → first and last day. */
export function monthBounds(month) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

/**
 * The dates a choice covers, and the heatmap's (at most 60 nights, the newest).
 * @param {{ range: string, month?: string, endNightOf: string }} c
 */
export function rangeOf({ range, month, endNightOf }) {
  const def = RANGES.find((r) => r.key === range) || RANGES[1];
  const b = def.days
    ? { from: shiftNight(endNightOf, 1 - def.days), to: endNightOf }
    : monthBounds(month || endNightOf.slice(0, 7));
  const [y, m] = b.from.split("-").map(Number);
  const label = def.days ? `Last ${def.label}` : `${MONTHS.split(" ")[m - 1]} ${y}`;
  const heatFrom = [b.from, shiftNight(b.to, 1 - HEATMAP_MAX_NIGHTS)].sort()[1];
  return { ...b, key: def.key, label, heatFrom };
}

/** "2026-12" moved by whole months. */
export function shiftMonth(month, by) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

/** The chart's sentence (aria-describedby): usual value, middle half, nights, dates. */
function chartText(series, metric, r) {
  const m = METRIC_VIEW[metric];
  const u = series.usual;
  if (u.median === null) return `${m.label}: no usable nights with a value in this range.`;
  const t = (v) => metricText(metric, v);
  const mid = u.n >= 4 ? ` (middle half ${t(u.q1)} to ${t(u.q3)})` : "";
  const dates = `${shortDate(r.from)} to ${shortDate(r.to)}`;
  return `${m.label}: usual ${t(u.median)} over ${plural(u.n, "night")}${mid}, ${dates}.`;
}

/**
 * @param {{ nights: any[], heat: any[], tags: any[], config: any, range: any,
 *   metric: string, includePoor: boolean }} input  range = rangeOf()
 */
export function trendsView({ nights, heat, tags, config, range, metric, includePoor }) {
  const t = config.trends;
  const recorded = nights.filter((n) => n.summary && !n.summary.short);
  if (recorded.length < t.minNights) {
    return {
      state: "tooLittleData",
      have: recorded.length,
      need: t.minNights,
      text: `${recorded.length} of ${t.minNights} nights recorded in this range.`,
      wider: RANGES.filter((x) => x.days && x.days > (Number(range.key) || 31)).slice(0, 1),
    };
  }
  const key = METRIC_KEYS.includes(metric) ? metric : "snore";
  const series = trendSeries(nights, { metric: key, window: t.rollingNights, includePoor });
  const fxMetric = EFFECT_METRICS.includes(key) ? key : "snore";
  const fx = tagEffects(nights, tags, {
    metric: fxMetric,
    minPerArm: t.minNightsPerArm,
    iters: t.bootstrapIters,
  });
  const effects = effectsView(fx, { metric: fxMetric, minPerArm: t.minNightsPerArm });
  const poor = series.left.poor;
  return {
    state: "ready",
    metric: key,
    chart: trendChart(series, { metric: key, from: range.from, to: range.to }),
    summary: chartText(series, key, range),
    lowQuality: poor > 0 && key !== "coverage",
    poorText:
      `${plural(poor, "night")} listened under ${config.report.lowCoveragePct} %: drawn ` +
      `hollow${includePoor ? " and counted, as you asked" : " and left out of the usual value"}.`,
    shortText: series.left.short ? `${plural(series.left.short, "short night")} not shown.` : null,
    changesText: series.changes.length ? "The dashed line marks a detection update." : null,
    table: series.points.map((p) => ({
      key: p.nightOf,
      date: fmtNight(p.nightOf),
      value: p.value === null ? "—" : metricText(key, p.value),
      note: p.out === "short" ? "too short" : p.out === "poor" ? "low coverage" : "",
    })),
    heatmap: heatmapView(heat, { from: range.heatFrom, to: range.to, config }),
    effects,
    tagGated: effects.rows.some((r) => r.gated),
  };
}
