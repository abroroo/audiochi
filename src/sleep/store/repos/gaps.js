/** Gap records (04 GapRecord), written immediately: launch recovery closes open ones. */
import { STORES } from "../schema";
import { prefixRange } from "../keys";
import { retryOnce } from "./retry";
import { keepValid } from "../validate";

const G = STORES.GAPS;

/** @param {{ recordStore: any, log?: any }} deps */
export function createGapsRepo({ recordStore, log }) {
  const bySession = async (sessionId) =>
    keepValid(
      G,
      await recordStore.query(G, { index: "bySession", range: prefixRange([sessionId]) }),
      log,
    );
  return {
    put: (gap) => retryOnce(() => recordStore.put(G, gap)),
    bySession,
    /** Gaps of a session that were never closed (the page died while they were open). */
    open: async (sessionId) => (await bySession(sessionId)).filter((g) => g.end === null),
  };
}
