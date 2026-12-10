/**
 * Covered time (08, "Covered time"): the session's wall time minus its gaps. Overlapping gaps
 * are merged first; open gaps (end null) run to the session end; gaps are clipped to it.
 */

/**
 * @template {{ start: number, end: number }} T
 * @param {T[]} list intervals in any order
 * @returns {{ start: number, end: number, causes: string[] }[]} sorted and disjoint
 */
export function mergeIntervals(list) {
  const sorted = [...list].filter((g) => g.end > g.start).sort((a, b) => a.start - b.start);
  const out = [];
  for (const g of sorted) {
    const last = out[out.length - 1];
    const cause = /** @type {any} */ (g).cause;
    if (last && g.start <= last.end) {
      last.end = Math.max(last.end, g.end);
      if (cause && !last.causes.includes(cause)) last.causes.push(cause);
    } else out.push({ start: g.start, end: g.end, causes: cause ? [cause] : [] });
  }
  return out;
}

/** End of a session for reports: its end, else its last heartbeat, else its start. */
export const sessionEnd = (s) => s.end ?? s.lastHeartbeatAt ?? s.start;

/**
 * Gaps of one session clipped to [start, end] and merged.
 * @param {{ start: number }} session
 * @param {{ start: number, end: number|null, cause: string }[]} gaps
 */
export function sessionGaps(session, gaps) {
  const end = sessionEnd(session);
  return mergeIntervals(
    gaps.map((g) => ({
      cause: g.cause,
      start: Math.max(session.start, g.start),
      end: Math.min(end, g.end ?? end),
    })),
  );
}

/**
 * @param {{ start: number }} session
 * @param {{ start: number, end: number|null, cause: string }[]} gaps
 * @returns {{ wallMs: number, gapMs: number, coveredMs: number }}
 */
export function coveredTime(session, gaps) {
  const wallMs = Math.max(0, sessionEnd(session) - session.start);
  const gapMs = sessionGaps(session, gaps).reduce((s, g) => s + g.end - g.start, 0);
  return { wallMs, gapMs, coveredMs: Math.max(0, wallMs - gapMs) };
}
