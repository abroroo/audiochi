/**
 * Repos for the batched, per-session records: events, episodes, minutes. Reads flush the
 * queue first so a caller never misses a record still waiting to be written.
 */
import { STORES } from "../schema";
import { prefixRange } from "../keys";
import { retryOnce } from "./retry";
import { keepValid } from "../validate";

/**
 * @param {{ store: string, recordStore: any, batcher: any, log?: any }} deps
 *   minutes are keyed [sessionId, t]; the others have a bySession index
 */
export function createBatchedRepo({ store, recordStore, batcher, log }) {
  const range = (sessionId) =>
    store === STORES.MINUTES
      ? { range: prefixRange([sessionId]) }
      : { index: "bySession", range: prefixRange([sessionId]) };
  return {
    add: (rec) => batcher.add(store, rec),
    async bySession(sessionId) {
      await batcher.flush();
      return keepValid(store, await recordStore.query(store, range(sessionId)), log);
    },
    /** Merge fields into a record, queued or already written. */
    async patch(key, patch) {
      if (batcher.patch(store, key, patch)) return;
      await batcher.flush(); // a batch in flight may hold it
      if (batcher.patch(store, key, patch)) return;
      await retryOnce(() => recordStore.patch(store, key, patch));
    },
  };
}
