/**
 * Heatmap model (07 "Trends"): one row per calendar day (newest at the bottom), one cell per
 * hour of the night. Shade = snoring per listened hour against a fixed scale, so two months
 * compare; hours the phone barely listened are hatched; days without a recording are empty
 * rows. Also the sentence for screen readers and the scale legend.
 */
import { heatmapHours } from "../analytics/heatmap";
import { shiftNight } from "./records";
import { shortDate } from "./trendChart";
import { fmtNum } from "./format";

/** Snoring per listened hour that gets the full colour (min/h). */
export const HEAT_CAP = 20;
const pad = (h) => String(h).padStart(2, "0");

/** Fill opacity for a cell value (min/h): faint for zero, full at HEAT_CAP. */
export const heatAlpha = (v) => Math.round((0.07 + 0.93 * Math.min(1, v / HEAT_CAP)) * 100) / 100;

/**
 * @param {any[]} rows analytics heatmapRow() per recorded night
 * @param {{ from: string, to: string, config: any }} o
 */
export function heatmapView(rows, { from, to, config }) {
  const hours = heatmapHours(config.trends.heatmapStartHour, config.trends.heatmapEndHour);
  const byNight = new Map(rows.map((r) => [r.nightOf, r]));
  const days = [];
  for (let n = from; n <= to; n = shiftNight(n, 1)) days.push(n);
  const lines = days.map((nightOf, i) => {
    const r = byNight.get(nightOf);
    const label = i % 7 === 0 || i === days.length - 1 ? shortDate(nightOf) : "";
    return {
      key: nightOf,
      label,
      recorded: !!r,
      cells: (r?.cells || []).map((c) => ({
        key: `${nightOf}-${c.hour}`,
        hatched: c.value === null,
        alpha: c.value === null ? 0 : heatAlpha(c.value),
      })),
    };
  });
  const sums = hours.map((_, i) => {
    const v = rows.map((r) => r.cells[i]?.value).filter((x) => x !== null && x !== undefined);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  });
  const best = sums.reduce((b, v, i) => (v !== null && (b < 0 || v > sums[b]) ? i : b), -1);
  const peak = best >= 0 && sums[best] > 0 ? best : -1;
  return {
    hours: hours.map((h, i) => ({ key: String(h), label: i % 3 === 0 ? pad(h) : "" })),
    rows: lines,
    nights: rows.length,
    summary:
      peak < 0
        ? `No counted snoring between ${pad(hours[0])}:00 and ${pad(hours.at(-1) + 1)}:00.`
        : `Across ${rows.length} nights, snoring was most common between ` +
          `${pad(hours[peak])}:00 and ${pad((hours[peak] + 1) % 24)}:00 ` +
          `(about ${fmtNum(sums[peak], 1)} min per listened hour).`,
    legend: [0, HEAT_CAP / 2, HEAT_CAP].map((v) => ({
      key: String(v),
      alpha: heatAlpha(v),
      label: v === HEAT_CAP ? `${v}+` : String(v),
    })),
  };
}
