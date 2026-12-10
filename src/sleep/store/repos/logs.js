/**
 * Persisted diagnostics (06 "logs"): log entries at or above store.logLevel, batched, keyed
 * [sessionId, at × 1000 + seq mod 1000] so keys sort by time and stay unique across a relaunch
 * (the in-memory log restarts its seq). Retention trims each session to store.logCapacity.
 */
import { STORES } from "../schema";
import { prefixRange } from "../keys";

const L = STORES.LOGS;
const LEVELS = ["debug", "info", "warn", "error"];

/** @param {{ recordStore: any, batcher: any, config: any }} deps */
export function createLogsRepo({ recordStore, batcher, config }) {
  const min = LEVELS.indexOf(config.store.logLevel);
  return {
    /** @param {string|null} sessionId @param {import("../../core/log").LogEntry} entry */
    add(sessionId, entry) {
      if (!sessionId || LEVELS.indexOf(entry.level) < min) return;
      batcher.add(L, {
        ...entry,
        sessionId,
        n: entry.seq,
        seq: entry.at * 1000 + (entry.seq % 1000),
      });
    },
    async bySession(sessionId) {
      await batcher.flush();
      return recordStore.query(L, { range: prefixRange([sessionId]) });
    },
    /** Keep the newest store.logCapacity entries of a session. @returns {Promise<number>} */
    async trim(sessionId) {
      await batcher.flush();
      const keys = await recordStore.keys(L, {
        range: prefixRange([sessionId]),
        reverse: true,
        limit: config.store.logCapacity + 1,
      });
      if (keys.length <= config.store.logCapacity) return 0;
      return recordStore.deleteRange(L, null, { lower: [sessionId], upper: keys[keys.length - 1] });
    },
  };
}
