// Session records for the spike: open, heartbeat, close, and closing sessions left open by a
// killed or reloaded page (each becomes a "killed" gap from its last heartbeat to now).
import { ENTRY, MAX_ORPHAN_GAP_MS } from "./constants";

/**
 * @typedef {{ id: string, start: number, end: number|null, status: "recording"|"closed",
 *   lastHeartbeatAt: number, endReason?: string, flags: object, ua?: string }} SpikeSession
 */

/** @param {number} now @returns {string} time-sortable id */
export function makeSessionId(now) {
  return `spk_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * @param {{ store: import("./memoryStore").SpikeStore, now: number, flags: object,
 *   ua?: string, id?: string }} args
 * @returns {Promise<SpikeSession>}
 */
export async function openSession({ store, now, flags, ua, id = makeSessionId(now) }) {
  const session = {
    id, start: now, end: null, status: "recording", lastHeartbeatAt: now, flags: { ...flags }, ua,
  };
  await store.putSession(session);
  return session;
}

/**
 * @param {import("./memoryStore").SpikeStore} store
 * @param {SpikeSession} session mutated in place and written
 * @param {number} now
 */
export async function heartbeat(store, session, now) {
  session.lastHeartbeatAt = now;
  await store.putSession(session);
}

/**
 * @param {import("./memoryStore").SpikeStore} store
 * @param {SpikeSession} session
 * @param {number} end
 * @param {string} reason
 */
export async function closeSession(store, session, end, reason) {
  Object.assign(session, { end, status: "closed", endReason: reason, lastHeartbeatAt: end });
  await store.putSession(session);
}

/**
 * Closes every session still marked "recording" (there should be none when no page is
 * recording). Logs a "killed" gap from the last heartbeat to `now` (capped) and ends the
 * session there, so the lost time counts against coverage instead of vanishing.
 * @param {{ store: import("./memoryStore").SpikeStore, now: number }} args
 * @returns {Promise<Array<{ session: SpikeSession, gapStart: number, gapEnd: number }>>}
 */
export async function recoverOrphans({ store, now }) {
  const open = (await store.listSessions()).filter((s) => s.status === "recording");
  const found = [];
  for (const session of open) {
    const gapStart = session.lastHeartbeatAt;
    const gapEnd = Math.max(gapStart, Math.min(now, gapStart + MAX_ORPHAN_GAP_MS));
    await store.addEntry({
      sessionId: session.id, t: now, kind: ENTRY.GAP, start: gapStart, end: gapEnd,
      cause: "killed", detail: "page closed or reloaded while recording",
    });
    await closeSession(store, session, gapEnd, "killed");
    found.push({ session, gapStart, gapEnd });
  }
  return found;
}
