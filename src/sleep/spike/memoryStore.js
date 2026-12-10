// In-memory SpikeStore: the test double for idbStore, and a fallback when IndexedDB is missing.

/**
 * @typedef {Object} SpikeStore
 * @property {(s: object) => Promise<void>} putSession
 * @property {(id: string) => Promise<object|undefined>} getSession
 * @property {() => Promise<object[]>} listSessions
 * @property {(e: object) => Promise<void>} addEntry
 * @property {(sessionId: string) => Promise<object[]>} listEntries
 * @property {() => Promise<void>} clear
 */

/** @returns {SpikeStore & { failNext(n?: number): void }} */
export function createMemoryStore() {
  const sessions = new Map();
  const entries = [];
  let failures = 0;
  const guard = () => {
    if (failures > 0) {
      failures -= 1;
      throw new Error("memory store: injected failure");
    }
  };
  return {
    async putSession(s) {
      guard();
      sessions.set(s.id, { ...s });
    },
    async getSession(id) {
      const s = sessions.get(id);
      return s && { ...s };
    },
    async listSessions() {
      return [...sessions.values()].map((s) => ({ ...s })).sort((a, b) => a.start - b.start);
    },
    async addEntry(e) {
      guard();
      entries.push({ ...e, id: entries.length + 1 });
    },
    async listEntries(sessionId) {
      return entries.filter((e) => e.sessionId === sessionId).map((e) => ({ ...e }));
    },
    async clear() {
      sessions.clear();
      entries.length = 0;
    },
    /** Make the next n writes reject (for error-path tests). */
    failNext(n = 1) {
      failures = n;
    },
  };
}
