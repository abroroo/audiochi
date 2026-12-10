/**
 * Timeline and hourly-bar geometry (07 "Timeline"; 08 "Hourly bars"). Positions are fractions
 * of the hour (0–1) so the SVG scales with its viewBox; every chart also gets a text summary
 * and table rows, because colour and shape are never the only signal.
 */
import { BAND_ORDER, classMeta } from "./classes";
import { fmtNum } from "./format";

const HOUR = 3600000;
const frac = (row, t) => Math.min(1, Math.max(0, (t - row.start) / HOUR));
const pad = (n) => String(n).padStart(2, "0");
const label = (row) => `${pad(row.hour)}:00${row.repeat ? " (2nd)" : ""}`;
/** Ticks narrower than this are widened so a 1 s cough stays visible. */
const MIN_W = 0.004;

/** @param {any} night engine.reports.night() result */
export function timelineRows(night) {
  const starts = night.sessions.slice(1).map((s) => s.start);
  return night.rows.map((row) => ({
    key: String(row.start),
    label: label(row),
    ticks: row.events
      .filter((e) => !e.suppressed)
      .map((e) => {
        const x = frac(row, e.start);
        const meta = classMeta(e.cls);
        return {
          id: e.id,
          x,
          w: Math.max(MIN_W, frac(row, e.end) - x),
          color: meta.color,
          cls: e.cls,
        };
      }),
    gaps: row.gaps.map((g) => ({
      x: frac(row, g.start),
      w: frac(row, g.end) - frac(row, g.start),
    })),
    episodes: row.episodes.map((p) => ({
      x: frac(row, p.start),
      w: Math.max(MIN_W, frac(row, p.end) - frac(row, p.start)),
    })),
    boundaries: starts.filter((t) => t >= row.start && t < row.end).map((t) => frac(row, t)),
  }));
}

/** Snore minutes per hour, stacked by band. */
export function hourBars(night) {
  const bars = night.rows.map((row) => {
    const bands = BAND_ORDER.map((b) => ({ ...b, min: row.snoreBandSec[b.key] / 60 }));
    return {
      key: String(row.start),
      label: label(row),
      bands,
      total: bands.reduce((s, b) => s + b.min, 0),
    };
  });
  const max = Math.max(1, ...bars.map((b) => b.total));
  return { bars, max: Math.ceil(max) };
}

/** One table row per hour, the accessible twin of both charts. */
export function hourTable(night) {
  return night.rows.map((row) => {
    const count = (cls) => row.events.filter((e) => e.cls === cls && !e.suppressed).length;
    const snoreSec = Object.values(row.snoreBandSec).reduce((a, b) => a + b, 0);
    const gapMin = row.gaps.reduce((s, g) => s + (g.end - g.start), 0) / 60000;
    return {
      key: String(row.start),
      hour: label(row),
      snoreMin: fmtNum(snoreSec / 60, 1),
      coughs: count("cough"),
      talk: count("talk"),
      other: row.events.length - count("cough") - count("talk") - count("snore"),
      gapMin: fmtNum(gapMin, 0),
    };
  });
}

/** Short text summary for aria-describedby. */
export function chartSummary(night) {
  const bars = hourBars(night).bars;
  const busiest = bars.reduce((b, x) => (x.total > (b?.total ?? 0) ? x : b), null);
  const gaps = night.gaps.length;
  const parts = [`${night.rows.length} hours shown.`];
  parts.push(
    busiest
      ? `Most snoring at ${busiest.label}: ${fmtNum(busiest.total, 1)} min.`
      : "No snoring counted.",
  );
  parts.push(
    gaps ? `${gaps} gap${gaps === 1 ? "" : "s"} in listening, drawn hatched.` : "No gaps.",
  );
  return parts.join(" ");
}

/** Legend entries: classes present tonight. */
export function legend(night) {
  const present = new Set(night.events.map((e) => e.cls));
  return [...present].sort().map((cls) => ({ cls, ...classMeta(cls) }));
}
