/**
 * Night landscape (07 "Night landscape", D38): the whole night as a terrain grid. Rows are
 * time (one per minute, merged for long nights, at most 480), columns are mel bands (bass →
 * treble), heights 0..1 from the per-minute spectrum. Nights recorded before landscapes have
 * loudness only: every column gets the minute's level and the grid says so; spectra are never
 * invented. Rows without listening are gaps (flat, drawn dimmed).
 */
import { decodeSpectrum } from "../analytics/spectrum";
import { BAND_LABELS, classMeta } from "./classes";
import { clockAmPm } from "./shareCard";
import { fmtClock } from "./format";
import { localParts } from "../core/localTime";

const MIN = 60000;
export const LANDSCAPE = Object.freeze({ maxRows: 480, cols: 32 });
export const LOUDNESS_NOTE = "loudness only (recorded before landscapes)";
const PRIORITY = ["snore", "cough", "talk", "breathing", "alarm", "other"];
const rank = (cls) => (PRIORITY.indexOf(cls) + 1 || 99);

function quantile(sorted, q) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))];
}

/** Rows (start, minutes) for a span, merging minutes so there are at most `maxRows`. */
function rowsFor(span, maxRows) {
  const t0 = Math.floor(span.start / MIN) * MIN;
  const n = Math.max(1, Math.ceil((span.end - t0) / MIN));
  const per = Math.ceil(n / maxRows);
  return { t0, per, count: Math.ceil(n / per) };
}

/** The best event of each row: snore first, one with a kept clip preferred. */
function eventsByRow({ events, clips }, t0, per, count) {
  const kept = new Set(clips.map((c) => c.id));
  const best = new Array(count).fill(null);
  const scoreOf = (e) => rank(e.cls) * 2 - (e.clipId && kept.has(e.clipId) ? 1 : 0);
  for (const e of events) {
    if (e.suppressed) continue;
    const from = Math.max(0, Math.floor((e.start - t0) / (per * MIN)));
    const to = Math.min(count - 1, Math.floor((Math.max(e.start, e.end - 1) - t0) / (per * MIN)));
    for (let r = from; r <= to; r++) {
      const cur = best[r];
      const score = scoreOf(e);
      if (!cur || score < scoreOf(cur)) best[r] = e;
    }
  }
  return { best, kept };
}

/**
 * @param {{ span: any, minutes: any[], events: any[], clips: any[] }} night
 *   engine.reports.night() (minutes added by the caller)
 * @param {{ maxRows?: number }} [o]
 */
export function landscapeGrid(night, { maxRows = LANDSCAPE.maxRows } = {}) {
  const tz = night.span.tz;
  const { t0, per, count } = rowsFor(night.span, maxRows);
  const byT = new Map(night.minutes.map((m) => [m.t, m]));
  const spectral = night.minutes.some((m) => m.spectrum);
  const cols = spectral
    ? decodeSpectrum(night.minutes.find((m) => m.spectrum).spectrum).length
    : LANDSCAPE.cols;
  const raw = new Float32Array(count * cols);
  const gap = new Array(count).fill(true);
  for (let r = 0; r < count; r++) {
    const sum = new Float64Array(cols);
    let n = 0;
    for (let k = 0; k < per; k++) {
      const m = byT.get(t0 + (r * per + k) * MIN);
      if (!m || !(m.coveredSec > 0)) continue;
      const levels = spectral ? decodeSpectrum(m.spectrum) : null;
      if (spectral && !levels) continue; // a minute without its spectrum: shown as a gap
      const level = levels ? null : (m.leqDb ?? m.l10Db ?? m.floorDb ?? null);
      if (!levels && level === null) continue;
      for (let c = 0; c < cols; c++) sum[c] += levels ? levels[c] : level;
      n++;
    }
    if (!n) continue;
    gap[r] = false;
    for (let c = 0; c < cols; c++) raw[r * cols + c] = sum[c] / n;
  }
  const live = [];
  raw.forEach((v, i) => !gap[Math.floor(i / cols)] && live.push(v));
  live.sort((a, b) => a - b);
  const lo = quantile(live, 0.05);
  const hi = Math.max(lo + 1e-6, quantile(live, 0.995));
  // loudness-only nights stay low: one level per minute is a contour, not a spectrum
  const scale = spectral ? 1 : 0.45;
  const norm = (v) => scale * Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  const heights = raw.map((v, i) => (gap[Math.floor(i / cols)] ? 0 : norm(v)));
  const { best, kept } = eventsByRow(night, t0, per, count);
  const rows = Array.from({ length: count }, (_, r) => {
    const e = best[r];
    const t = t0 + r * per * MIN;
    return {
      t,
      gap: gap[r],
      cls: e?.cls ?? null,
      color: e ? classMeta(e.cls).color : null,
      eventId: e?.id ?? null,
      clipId: e?.clipId && kept.has(e.clipId) ? e.clipId : null,
      band: e?.cls === "snore" ? (BAND_LABELS[e.band] ?? null) : null,
      at: e?.start ?? t,
    };
  });
  const ticks = [];
  rows.forEach((row, r) => {
    const h = localParts(row.t, tz).h;
    const prev = r ? localParts(rows[r - 1].t, tz).h : h;
    if (h !== prev) ticks.push({ row: r, label: `${String(h).padStart(2, "0")}:00` });
  });
  return {
    rows,
    cols,
    heights,
    ticks,
    tz,
    minutesPerRow: per,
    from: fmtClock(night.span.start, tz),
    to: fmtClock(night.span.end, tz),
    mode: spectral ? "spectral" : "loudness",
    note: spectral ? null : LOUDNESS_NOTE,
  };
}

/** "3:12 am · Snore · loud", "3:12 am · quiet" or "3:12 am · not listening". */
export function landscapeReadout(grid, r) {
  const row = grid.rows[Math.min(grid.rows.length - 1, Math.max(0, r))];
  const time = clockAmPm(row.cls ? row.at : row.t, grid.tz);
  if (row.gap) return `${time} · not listening`;
  if (!row.cls) return `${time} · quiet`;
  return [time, classMeta(row.cls).label, row.band].filter(Boolean).join(" · ");
}

/** The row nearest a fraction of the night (the scrubber). */
export const rowAt = (grid, f) =>
  Math.min(grid.rows.length - 1, Math.max(0, Math.round(f * (grid.rows.length - 1))));
