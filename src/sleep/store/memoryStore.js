/**
 * In-memory RecordStore (03): the same contract as the IndexedDB store, used as a test double
 * and by simulated nights. It mimics IndexedDB where it matters: structured clones, key order,
 * compound and sparse indexes, all-or-nothing transactions. `setFault` makes writes fail with a
 * DOM-style error name (e.g. "QuotaExceededError") to simulate a full disk.
 */
import { ERROR_CODES, SleepError, toStoreError } from "../core/errors";
import { compareKeys, inRange, keyOf, keyString } from "./keys";
import { schemaFromMigrations } from "./migrations";

const domError = (name, message = name) => Object.assign(new Error(message), { name });

/**
 * @param {{ schema?: Record<string, { keyPath: any, indexes: Record<string, any> }> }} [opts]
 * @returns {any} RecordStore plus setFault(fn) and the RecordStore methods
 */
export function createMemoryRecordStore({ schema = schemaFromMigrations() } = {}) {
  /** @type {Record<string, Map<string, { key: any, value: any }>>} */
  const data = Object.fromEntries(Object.keys(schema).map((s) => [s, new Map()]));
  let fault = () => null;

  function table(store) {
    if (!data[store])
      throw toStoreError(domError("NotFoundError", `no store ${store}`), { op: "open", store });
    return data[store];
  }

  function guard(op, store) {
    table(store);
    const name = fault(op, store);
    if (name) throw toStoreError(domError(name), { op, store });
  }

  function primaryKey(store, record) {
    const key = keyOf(record, schema[store].keyPath);
    if (key === undefined)
      throw toStoreError(domError("DataError", "no valid key"), { op: "put", store });
    return key;
  }

  /** Entries of a store sorted by an index (or the primary key), filtered by range. */
  function select(store, { index, range, reverse = false, limit } = {}) {
    const path = index ? schema[store].indexes[index] : schema[store].keyPath;
    if (path === undefined)
      throw toStoreError(domError("NotFoundError", `no index ${index}`), { op: "query", store });
    const rows = [];
    for (const e of table(store).values()) {
      const k = index ? keyOf(e.value, path) : e.key;
      if (k !== undefined && inRange(k, range)) rows.push({ k, e });
    }
    rows.sort((a, b) => compareKeys(a.k, b.k) || compareKeys(a.e.key, b.e.key));
    if (reverse) rows.reverse();
    return (limit ? rows.slice(0, limit) : rows).map((r) => r.e);
  }

  const run = async (fn) => fn();
  const ops = {
    put: (store, rec) => [store, "put", rec],
    delete: (store, key) => [store, "delete", key],
  };

  function apply(list) {
    const staged = list.map(([store, op, arg]) => {
      guard(op, store);
      return op === "put" ? [store, primaryKey(store, arg), structuredClone(arg)] : [store, arg];
    });
    for (const [store, key, value] of staged) {
      if (value === undefined) table(store).delete(keyString(key));
      else table(store).set(keyString(key), { key, value });
    }
  }

  return {
    async open() {},
    close() {},
    setFault(fn) {
      fault = fn || (() => null);
    },
    put: (store, rec) => run(() => apply([ops.put(store, rec)])),
    putMany: (store, recs) => run(() => apply(recs.map((r) => ops.put(store, r)))),
    get: (store, key) =>
      run(() => {
        guard("get", store);
        const e = table(store).get(keyString(key));
        return e ? structuredClone(e.value) : undefined;
      }),
    query: (store, opts) =>
      run(() => (guard("query", store), select(store, opts).map((e) => structuredClone(e.value)))),
    keys: (store, opts = {}) =>
      run(() => (guard("keys", store), select(store, opts).map((e) => e.key))),
    count: (store, opts) => run(() => (guard("count", store), select(store, opts).length)),
    delete: (store, key) => run(() => apply([ops.delete(store, key)])),
    deleteRange: (store, index, range) =>
      run(() => {
        const keys = select(store, { index, range }).map((e) => e.key);
        apply(keys.map((k) => ops.delete(store, k)));
        return keys.length;
      }),
    clear: (store) =>
      run(() => apply([...table(store).values()].map((e) => ops.delete(store, e.key)))),
    patch: (store, key, patch) =>
      run(() => {
        guard("patch", store);
        const e = table(store).get(keyString(key));
        if (!e) throw new SleepError(ERROR_CODES.NOT_FOUND, `${store} ${keyString(key)} not found`);
        const next = { ...e.value, ...patch };
        apply([ops.put(store, next)]);
        return structuredClone(next);
      }),
    /** Writes queued by `fn` (sync) apply together or not at all. */
    tx: (stores, mode, fn) =>
      run(() => {
        const list = [];
        const result = fn({
          put: (store, rec) => list.push(ops.put(store, rec)),
          delete: (store, key) => list.push(ops.delete(store, key)),
        });
        apply(list);
        return result;
      }),
  };
}
