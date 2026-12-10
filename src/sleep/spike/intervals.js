// Interval helpers for the morning report: merge overlapping gaps (first cause wins, the
// others are kept), clip to the session, and fill the covered spans between gaps.

/** @typedef {{ start: number, end: number, cause: string, causes?: string[] }} Gap */

/**
 * Merges overlapping or touching gaps. Input order does not matter.
 * @param {Gap[]} gaps
 * @returns {Array<Gap & { causes: string[] }>}
 */
export function mergeGaps(gaps) {
  const sorted = gaps.filter((g) => g.end > g.start).sort((a, b) => a.start - b.start);
  const out = [];
  for (const g of sorted) {
    const last = out[out.length - 1];
    if (last && g.start <= last.end) {
      last.end = Math.max(last.end, g.end);
      if (!last.causes.includes(g.cause)) last.causes.push(g.cause);
    } else {
      out.push({ start: g.start, end: g.end, cause: g.cause, causes: [g.cause] });
    }
  }
  return out;
}

/**
 * @param {Gap[]} gaps
 * @param {number} start
 * @param {number} end
 * @returns {Gap[]} gaps cut to [start, end], empty ones dropped
 */
export function clipGaps(gaps, start, end) {
  return gaps
    .map((g) => ({ ...g, start: Math.max(g.start, start), end: Math.min(g.end, end) }))
    .filter((g) => g.end > g.start);
}

/**
 * @param {Gap[]} merged sorted, non-overlapping gaps inside [start, end]
 * @param {number} start
 * @param {number} end
 * @returns {Array<{ start: number, end: number, ok: boolean, cause?: string }>} timeline
 */
export function toSegments(merged, start, end) {
  const out = [];
  let cursor = start;
  for (const g of merged) {
    if (g.start > cursor) out.push({ start: cursor, end: g.start, ok: true });
    out.push({ start: g.start, end: g.end, ok: false, cause: g.cause });
    cursor = g.end;
  }
  if (end > cursor) out.push({ start: cursor, end, ok: true });
  return out;
}
