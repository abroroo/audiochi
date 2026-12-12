/**
 * Tag effects model (07 "Trends", 08 "Tag effects"): one line per tag in plain words,
 * gated tags greyed with "needs more nights", and an interval bar on a shared axis centred on
 * zero. "Associated, not proven" always; "no clear difference" when the interval crosses 0.
 */
import { METRIC_VIEW, niceCeil } from "./trendMetrics";

const sign = (v, d) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toFixed(d)}`;

/**
 * @param {any[]} fx analytics tagEffects()
 * @param {{ metric: string, minPerArm: number }} o
 */
export function effectsView(fx, { metric, minPerArm }) {
  const m = METRIC_VIEW[metric];
  const d = Math.max(1, m.digits);
  const open = fx.filter((r) => !r.gated);
  const span = niceCeil(Math.max(0, ...open.flatMap((r) => [Math.abs(r.lo), Math.abs(r.hi)])));
  const at = (v) => Math.round(((v + span) / (2 * span)) * 1000) / 10; // percent of width
  const rows = fx.map((r) => {
    const counts = `${r.nWith} with, ${r.nWithout} without`;
    if (r.gated) {
      return {
        key: r.tagId,
        name: r.name,
        gated: true,
        text: "Needs more nights",
        sub: `${counts}; ${minPerArm} of each needed`,
      };
    }
    const range = `95 % range ${sign(r.lo, d)} to ${sign(r.hi, d)}`;
    return {
      key: r.tagId,
      name: r.name,
      gated: false,
      clear: r.clear,
      text: r.clear
        ? `${sign(r.effect, d)} ${m.unit} ${m.label.toLowerCase()}`
        : "No clear difference",
      sub: `${range} · ${counts}`,
      bar: { lo: at(r.lo), hi: at(r.hi), mid: at(r.effect) },
    };
  });
  return {
    metric,
    label: m.label,
    rows,
    // no axis when every tag is gated: there is no bar to read it against
    axis: open.length ? { left: `−${span}`, right: `+${span}`, unit: m.unit } : null,
    empty: rows.length === 0,
    note:
      "Nights with a tag against nights without it; low-coverage nights left out. " +
      "Associated, not proven.",
  };
}
