// IndexedDB SpikeStore. Every write is its own transaction so a killed page loses at most
// the record in flight. Sessions live in one store, samples/events/gaps in another.
import { DB_NAME, DB_VERSION, ENTRIES_STORE, SESSIONS_STORE } from "./constants";

/** @param {IDBRequest} req @returns {Promise<any>} */
function done(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** @param {IDBTransaction} tx @returns {Promise<void>} */
function committed(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("transaction aborted"));
  });
}

/**
 * Opens (and creates if needed) the spike database.
 * @param {IDBFactory} idb
 * @returns {Promise<IDBDatabase>}
 */
export function openSpikeDb(idb) {
  const req = idb.open(DB_NAME, DB_VERSION);
  req.onupgradeneeded = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
      db.createObjectStore(SESSIONS_STORE, { keyPath: "id" });
    }
    if (!db.objectStoreNames.contains(ENTRIES_STORE)) {
      const entries = db.createObjectStore(ENTRIES_STORE, { keyPath: "id", autoIncrement: true });
      entries.createIndex("sessionId", "sessionId");
    }
  };
  return done(req);
}

/**
 * @param {IDBFactory} idb usually `window.indexedDB`
 * @returns {Promise<import("./memoryStore").SpikeStore>}
 */
export async function createIdbStore(idb) {
  const db = await openSpikeDb(idb);

  /** @param {string} name @param {"readonly"|"readwrite"} mode */
  const store = (name, mode) => {
    const tx = db.transaction(name, mode);
    return { tx, os: tx.objectStore(name) };
  };
  const write = async (name, fn) => {
    const { tx, os } = store(name, "readwrite");
    fn(os);
    await committed(tx);
  };

  return {
    putSession: (s) => write(SESSIONS_STORE, (os) => os.put(s)),
    getSession: (id) => done(store(SESSIONS_STORE, "readonly").os.get(id)),
    async listSessions() {
      const all = await done(store(SESSIONS_STORE, "readonly").os.getAll());
      return all.sort((a, b) => a.start - b.start);
    },
    addEntry: (e) => write(ENTRIES_STORE, (os) => os.add(e)),
    listEntries: (sessionId) =>
      done(store(ENTRIES_STORE, "readonly").os.index("sessionId").getAll(sessionId)),
    async clear() {
      await write(SESSIONS_STORE, (os) => os.clear());
      await write(ENTRIES_STORE, (os) => os.clear());
    },
  };
}
