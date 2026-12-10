/**
 * Nights from sessions (08, "Several sessions with the same nightOf are merged"). A night is
 * every session sharing a nightOf; its span runs from the first start to the last end, and
 * session boundaries are kept for the timeline.
 */
import { sessionEnd } from "./covered";

/**
 * @param {any[]} sessions sessions of one night, any order
 * @returns {{ nightOf: string, tz: string, start: number, end: number, sessionIds: string[],
 *   boundaries: { start: number, end: number, id: string }[] }}
 */
export function nightSpan(sessions) {
  const list = [...sessions].sort((a, b) => a.start - b.start);
  const first = list[0];
  return {
    nightOf: first.nightOf,
    tz: first.tz || "UTC",
    start: first.start,
    end: Math.max(...list.map(sessionEnd)),
    sessionIds: list.map((s) => s.id),
    boundaries: list.map((s) => ({ start: s.start, end: sessionEnd(s), id: s.id })),
  };
}

/**
 * Group sessions into nights, newest night first.
 * @param {any[]} sessions
 * @returns {{ nightOf: string, sessions: any[] }[]}
 */
export function groupNights(sessions) {
  const map = new Map();
  for (const s of sessions) {
    if (!map.has(s.nightOf)) map.set(s.nightOf, []);
    map.get(s.nightOf).push(s);
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([nightOf, list]) => ({ nightOf, sessions: list.sort((a, b) => a.start - b.start) }));
}
