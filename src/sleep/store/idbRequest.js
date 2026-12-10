/**
 * Small promise helpers over raw IndexedDB: opening with migrations, requests, transactions,
 * cursors, and conversion of the backend-neutral KeyRange (store/keys.js) into an IDBKeyRange.
 * No globals: the factory and the IDBKeyRange constructor are injected.
 */
import { latestVersion } from "./migrations";

const abortError = () => Object.assign(new Error("transaction aborted"), { name: "AbortError" });

/** @returns {Promise<any>} the request result */
export function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** @returns {Promise<void>} resolves on complete, rejects on error or abort */
export function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || abortError());
    tx.onabort = () => reject(tx.error || abortError());
  });
}

/**
 * @param {any} IDBKeyRange the host's IDBKeyRange
 * @param {import("./keys").KeyRange|undefined} range
 * @returns {any} an IDBKeyRange, or undefined for "everything"
 */
export function toIdbRange(IDBKeyRange, range) {
  if (!range) return undefined;
  if ("only" in range) return IDBKeyRange.only(range.only);
  const { lower, upper, lowerOpen = false, upperOpen = false } = range;
  if (lower !== undefined && upper !== undefined) {
    return IDBKeyRange.bound(lower, upper, lowerOpen, upperOpen);
  }
  if (lower !== undefined) return IDBKeyRange.lowerBound(lower, lowerOpen);
  if (upper !== undefined) return IDBKeyRange.upperBound(upper, upperOpen);
  return undefined;
}

/**
 * Walk a cursor, calling `visit(cursor)` for each row until it returns false or `limit` rows.
 * @returns {Promise<number>} rows visited
 */
export function walk(
  source,
  { range, direction = "next", limit = Infinity, keysOnly = false },
  visit,
) {
  return new Promise((resolve, reject) => {
    const req =
      keysOnly && source.openKeyCursor
        ? source.openKeyCursor(range, direction)
        : source.openCursor(range, direction);
    let n = 0;
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor || n >= limit) return resolve(n);
      n++;
      if (visit(cursor) === false) return resolve(n);
      cursor.continue();
    };
  });
}

/**
 * Open the database at the migrations' latest version, running each newer migration's `up`
 * inside onupgradeneeded.
 * @returns {Promise<any>} the IDBDatabase
 */
export function openDatabase(factory, name, migrations, onBlocked) {
  return new Promise((resolve, reject) => {
    const req = factory.open(name, latestVersion(migrations));
    req.onupgradeneeded = (e) => {
      const sorted = [...migrations].sort((a, b) => a.version - b.version);
      for (const m of sorted) if (m.version > e.oldVersion) m.up(req.result, req.transaction);
    };
    req.onblocked = () => onBlocked?.();
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}

/** All-or-nothing: a body that throws must not leave earlier writes to commit. */
export function abortQuietly(tx) {
  try {
    tx?.abort();
  } catch {
    // already finished or aborted
  }
}
