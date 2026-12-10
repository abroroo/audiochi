/** Clip records (06 ClipRecord). The audio bytes live in the ClipStore, not here. */
import { STORES } from "../schema";
import { prefixRange } from "../keys";
import { retryOnce } from "./retry";

const C = STORES.CLIPS;

/** @param {{ recordStore: any }} deps */
export function createClipsRepo({ recordStore }) {
  return {
    put: (rec) => retryOnce(() => recordStore.put(C, rec)),
    get: (id) => recordStore.get(C, id),
    remove: (id) => retryOnce(() => recordStore.delete(C, id)),
    patch: (id, patch) => retryOnce(() => recordStore.patch(C, id, patch)),
    bySession: (sessionId) =>
      recordStore.query(C, { index: "bySession", range: prefixRange([sessionId]) }),
    all: () => recordStore.query(C),
    /** Unstarred clips whose expiry is before `now`. */
    expired: async (now) =>
      (
        await recordStore.query(C, { index: "byExpiry", range: { upper: now, upperOpen: true } })
      ).filter((c) => !c.starred),
  };
}
