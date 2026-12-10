/**
 * IndexedDB RecordStore (03, 06). Opens lazily on first use, runs migrations in
 * onupgradeneeded, runs data migrations (`after`) once, and closes itself when another window
 * upgrades the database. Every failure rejects with a SleepError whose detail keeps the DOM
 * error name (QuotaExceededError means "storage full").
 */
import { ERROR_CODES, SleepError, toStoreError } from "../core/errors";
import { DB_NAME } from "./schema";
import { MIGRATIONS } from "./migrations";
import { abortQuietly, done, openDatabase, request, toIdbRange, walk } from "./idbRequest";
import { runAfterMigrations } from "./afterMigrations";

/**
 * @param {{ factory: any, IDBKeyRange: any, name?: string, migrations?: any[],
 *   onVersionChange?: (why: "blocked"|"versionchange") => void, log?: any }} deps
 */
export function createIdbRecordStore(deps) {
  const { factory, IDBKeyRange, name = DB_NAME, migrations = MIGRATIONS } = deps;
  let db = null;
  let opening = null;
  let api = null;

  async function open() {
    if (db) return;
    opening =
      opening ||
      (async () => {
        try {
          const handle = await openDatabase(factory, name, migrations, () =>
            deps.onVersionChange?.("blocked"),
          );
          handle.onversionchange = () => {
            handle.close();
            db = null;
            deps.log?.warn("store", "database upgraded in another window");
            deps.onVersionChange?.("versionchange");
          };
          db = handle;
          await runAfterMigrations(api, migrations);
        } catch (err) {
          throw toStoreError(err, { op: "open", store: name });
        } finally {
          opening = null;
        }
      })();
    await opening;
  }

  /** Run `body(tx)` in a transaction; resolve with its value once the tx commits. */
  async function within(stores, mode, op, body) {
    let tx = null;
    try {
      await open();
      tx = db.transaction(stores, mode);
      const finished = done(tx);
      finished.catch(() => {}); // awaited below; avoids an unhandled rejection when body throws
      const value = await body(tx);
      await finished;
      return value;
    } catch (err) {
      abortQuietly(tx);
      throw toStoreError(err, { op, store: [].concat(stores).join(",") });
    }
  }

  const source = (tx, store, index) => {
    const os = tx.objectStore(store);
    return index ? os.index(index) : os;
  };
  const range = (r) => toIdbRange(IDBKeyRange, r);

  async function rows(store, { index, range: r, limit, reverse = false } = {}, keysOnly) {
    return within(store, "readonly", keysOnly ? "keys" : "query", async (tx) => {
      const src = source(tx, store, index);
      if (!reverse) {
        const fn = keysOnly ? "getAllKeys" : "getAll";
        return request(src[fn](range(r), limit || undefined));
      }
      const out = [];
      await walk(src, { range: range(r), direction: "prev", limit, keysOnly }, (c) => {
        out.push(keysOnly ? c.primaryKey : c.value);
      });
      return out;
    });
  }

  api = {
    open,
    close() {
      db?.close();
      db = null;
    },
    put: (store, rec) =>
      within(store, "readwrite", "put", (tx) => void tx.objectStore(store).put(rec)),
    putMany: (store, recs) =>
      within(store, "readwrite", "putMany", (tx) => {
        const os = tx.objectStore(store);
        recs.forEach((r) => os.put(r));
      }),
    get: (store, key) =>
      within(store, "readonly", "get", (tx) => request(tx.objectStore(store).get(key))),
    query: (store, opts) => rows(store, opts, false),
    keys: (store, opts) => rows(store, opts, true),
    count: (store, { index, range: r } = {}) =>
      within(store, "readonly", "count", (tx) => request(source(tx, store, index).count(range(r)))),
    delete: (store, key) =>
      within(store, "readwrite", "delete", (tx) => void tx.objectStore(store).delete(key)),
    deleteRange: (store, index, r) =>
      within(store, "readwrite", "deleteRange", (tx) =>
        walk(source(tx, store, index), { range: range(r) }, (c) => void c.delete()),
      ),
    clear: (store) =>
      within(store, "readwrite", "clear", (tx) => void tx.objectStore(store).clear()),
    patch: (store, key, patch) =>
      within(store, "readwrite", "patch", async (tx) => {
        const os = tx.objectStore(store);
        const cur = await request(os.get(key));
        if (!cur) {
          throw new SleepError(ERROR_CODES.NOT_FOUND, `${store} ${JSON.stringify(key)} not found`);
        }
        const next = { ...cur, ...patch };
        os.put(next);
        return next;
      }),
    tx: (stores, mode, fn) =>
      within(stores, mode, "tx", (tx) =>
        fn({
          put: (store, rec) => void tx.objectStore(store).put(rec),
          delete: (store, key) => void tx.objectStore(store).delete(key),
        }),
      ),
  };
  return api;
}
