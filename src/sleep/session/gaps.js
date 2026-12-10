/**
 * Coverage gaps: every span the app was not really listening. One gap is open at a time;
 * overlapping causes merge into it (the first cause wins, later ones go in `detail`). Gaps are
 * written immediately, not batched, because launch recovery depends on them.
 * Also pure helpers to merge gap lists and compute covered time (property-tested).
 */
import { EVENTS } from "../core/events";
import { ID_PREFIXES } from "../core/ids";

/** @typedef {{ id: string, sessionId: string, start: number, end: number|null, cause: string,
 *   detail?: string }} GapRecord */

/**
 * @param {{ ids: any, bus: any, write: (gap: GapRecord) => void }} deps
 * @returns {{ setSession(id: string): void,
 *   open(cause: string, at: number, detail?: string): GapRecord,
 *   close(at: number, opts?: { cause?: string }): GapRecord|null,
 *   record(cause: string, start: number, end: number, detail?: string): GapRecord,
 *   current(): GapRecord|null }}
 */
export function createGaps({ ids, bus, write }) {
  let sessionId = null;
  let cur = null;

  function save(gap, type) {
    const copy = { ...gap };
    write(copy);
    bus.emit(type, copy);
    return copy;
  }

  return {
    setSession(id) {
      sessionId = id;
      cur = null;
    },
    open(cause, at, detail) {
      if (cur) {
        const extra = detail ? `${cause}:${detail}` : cause;
        cur.detail = cur.detail ? `${cur.detail},${extra}` : extra;
        write({ ...cur });
        return { ...cur };
      }
      cur = { id: ids.next(ID_PREFIXES.gap), sessionId, start: at, end: null, cause };
      if (detail) cur.detail = detail;
      return save(cur, EVENTS.GAP_OPENED);
    },
    /** Close the open gap; with `cause`, only when it is that gap's cause. */
    close(at, { cause } = {}) {
      if (!cur || (cause && cur.cause !== cause)) return null;
      cur.end = Math.max(cur.start, at);
      const closed = save(cur, EVENTS.GAP_CLOSED);
      cur = null;
      return closed;
    },
    /** Write an already-finished gap (e.g. a detected clock jump). */
    record(cause, start, end, detail) {
      const gap = { id: ids.next(ID_PREFIXES.gap), sessionId, start, end, cause };
      if (detail) gap.detail = detail;
      return save(gap, EVENTS.GAP_CLOSED);
    },
    current: () => (cur ? { ...cur } : null),
  };
}

/**
 * Merge gaps into sorted, disjoint [start, end] spans clipped to the session.
 * Open gaps (end null) run to the session end.
 * @param {{ start: number, end: number|null }[]} gaps
 * @param {number} sessionStart
 * @param {number} sessionEnd
 * @returns {{ start: number, end: number }[]}
 */
export function mergeGaps(gaps, sessionStart, sessionEnd) {
  const spans = gaps
    .map((g) => ({
      start: Math.max(sessionStart, g.start),
      end: Math.min(sessionEnd, g.end ?? sessionEnd),
    }))
    .filter((g) => g.end > g.start)
    .sort((a, b) => a.start - b.start);
  const out = [];
  for (const g of spans) {
    const last = out[out.length - 1];
    if (last && g.start <= last.end) last.end = Math.max(last.end, g.end);
    else out.push({ ...g });
  }
  return out;
}

/** Covered time (ms) of a session: duration minus merged gap time. */
export function coveredMs(sessionStart, sessionEnd, gaps) {
  const gapMs = mergeGaps(gaps, sessionStart, sessionEnd).reduce((s, g) => s + g.end - g.start, 0);
  return Math.max(0, sessionEnd - sessionStart - gapMs);
}
