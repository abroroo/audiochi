/**
 * Month view (07 "Trends"): a Monday-first calendar of one month, each day a link to its
 * night with the chosen metric, shaded against the month's highest value. Days without a
 * recording are plain, short and low-coverage nights say so, future days are dimmed.
 */
import { leftOut, metricValue } from "../analytics/trends";
import { METRIC_VIEW, metricText } from "./trendMetrics";
import { fmtNight, fmtNum } from "./format";
import { monthBounds } from "./trends";
import { shiftNight } from "./records";

export const WEEKDAYS = Object.freeze(["M", "T", "W", "T", "F", "S", "S"]);
const NOTE = { short: "too short", poor: "low coverage" };

/**
 * @param {any[]} nights trends nights of the month
 * @param {{ month: string, metric: string, endNightOf: string }} o
 */
export function monthGrid(nights, { month, metric, endNightOf }) {
  const { from, to } = monthBounds(month);
  const byNight = new Map(nights.map((n) => [n.nightOf, n]));
  const lead = (new Date(`${from}T00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const values = nights.filter((n) => !leftOut(n)).map((n) => metricValue(n, metric));
  const max = Math.max(0, ...values.filter((v) => v !== null));
  const digits = Math.min(1, METRIC_VIEW[metric].digits);
  const cells = Array.from({ length: lead }, (_, i) => ({ key: `lead${i}`, blank: true }));
  for (let n = from; n <= to; n = shiftNight(n, 1)) {
    const night = byNight.get(n);
    const out = night ? leftOut(night) : null;
    const value = night && out !== "short" ? metricValue(night, metric) : null;
    const state = n > endNightOf ? "future" : !night ? "none" : out || "ok";
    const what = !night ? "no recording" : NOTE[out] || "";
    const shown = value === null ? "" : metricText(metric, value);
    cells.push({
      key: n,
      day: Number(n.slice(8)),
      state,
      value: value === null ? "" : fmtNum(value, digits),
      alpha: state === "ok" && value !== null && max > 0 ? 0.12 + 0.6 * (value / max) : 0,
      href: night ? `/sleep/night?id=${n}` : null,
      label: `${fmtNight(n)}: ${[shown, what].filter(Boolean).join(", ") || "no value"}`,
    });
  }
  while (cells.length % 7) cells.push({ key: `tail${cells.length}`, blank: true });
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return { weeks, recorded: nights.length };
}
