/**
 * Hour-by-hour views of a night (07 "Timeline", 08 "Hourly bars"): one row per local hour,
 * with event ticks, gaps and episodes clipped to the row, and counted snore seconds by
 * loudness band. Rows follow the local clock in the night's zone; a DST repeat shows the
 * same label twice (marked `repeat`).
 */
import { localHourStart, localParts } from "../core/localTime";

const HOUR = 3600000;
const BANDS = ["quiet", "light", "loud", "veryLoud"];

/** Split `[start, end)` over the rows it touches; `add(row, from, to)` for each piece. */
function spread(rows, start, end, add) {
  for (const row of rows) {
    const from = Math.max(start, row.start);
    const to = Math.min(end, row.end);
    if (to > from || (to === from && start === end && from >= row.start && from < row.end)) {
      add(row, from, to);
    }
  }
}

/**
 * @param {{ start: number, end: number, tz: string }} span the night (see merge.nightSpan)
 * @returns {{ start: number, end: number, hour: number, repeat: boolean }[]}
 */
export function hourRows({ start, end, tz }) {
  const rows = [];
  const seen = new Set();
  for (let t = localHourStart(start, tz); t < Math.max(end, start + 1); t += HOUR) {
    const hour = localParts(t, tz).h;
    rows.push({ start: t, end: t + HOUR, hour, repeat: seen.has(hour) });
    seen.add(hour);
  }
  return rows;
}

/**
 * @param {{ span: { start: number, end: number, tz: string }, events: any[], gaps: any[],
 *   episodes: any[], snore: any[] }} input  snore = counted snore events
 */
export function hourly({ span, events, gaps, episodes, snore }) {
  const rows = hourRows(span).map((r) => ({
    ...r,
    events: [],
    gaps: [],
    episodes: [],
    snoreBandSec: Object.fromEntries(BANDS.map((b) => [b, 0])),
  }));
  for (const e of events) spread(rows, e.start, e.end, (r) => r.events.push(e));
  for (const g of gaps)
    spread(rows, g.start, g.end, (r, a, b) => r.gaps.push({ ...g, start: a, end: b }));
  for (const p of episodes) {
    spread(rows, p.start, p.end ?? p.start, (r, a, b) =>
      r.episodes.push({ ...p, start: a, end: b }),
    );
  }
  for (const e of snore) {
    spread(rows, e.start, e.end, (r, a, b) => {
      r.snoreBandSec[e.band in r.snoreBandSec ? e.band : "quiet"] += (b - a) / 1000;
    });
  }
  return rows;
}

/** Local hour start (epoch ms) with the most counted snore seconds, or null. */
export function snorePeakHour(snore, tz) {
  const by = new Map();
  for (const e of snore) {
    const h = localHourStart(e.start, tz);
    by.set(h, (by.get(h) || 0) + (e.end - e.start));
  }
  let best = null;
  for (const [h, ms] of by) if (best === null || ms > by.get(best)) best = h;
  return best;
}
