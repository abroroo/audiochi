/**
 * Session records (06 SessionRecord). Written immediately (status, heartbeat, end), because
 * launch recovery depends on them.
 */
import { STORES } from "../schema";
import { retryOnce } from "./retry";
import { keepValid } from "../validate";

const S = STORES.SESSIONS;

/** @param {{ recordStore: any, log?: any }} deps */
export function createSessionsRepo({ recordStore, log }) {
  const valid = (rows) => keepValid(S, rows, log);
  return {
    create: (rec) => retryOnce(() => recordStore.put(S, rec)),
    /** @returns {Promise<object>} the updated record */
    update: (id, patch) => retryOnce(() => recordStore.patch(S, id, patch)),
    remove: (id) => retryOnce(() => recordStore.delete(S, id)),
    get: (id) => recordStore.get(S, id),
    /** Sessions whose status is one of `statuses`, oldest first. */
    async withStatus(statuses) {
      const lists = await Promise.all(
        statuses.map((st) => recordStore.query(S, { index: "byStatus", range: { only: st } })),
      );
      return valid(lists.flat()).sort((a, b) => a.start - b.start);
    },
    byNight: async (nightOf) =>
      valid(await recordStore.query(S, { index: "byNight", range: { only: nightOf } })),
    /** Sessions whose nightOf lies in a range ("YYYY-MM-DD" strings sort as dates). */
    inNights: async ({ from, to, toOpen = false }) =>
      valid(
        await recordStore.query(S, {
          index: "byNight",
          range: { lower: from ?? "", upper: to, upperOpen: toOpen },
        }),
      ),
    /** Newest first by default. */
    list: async ({ limit, reverse = true } = {}) =>
      valid(await recordStore.query(S, { index: "byStart", limit, reverse })),
  };
}
