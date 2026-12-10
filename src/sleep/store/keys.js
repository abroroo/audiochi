/**
 * IndexedDB key rules in plain JS: key extraction from key paths, the IndexedDB key order
 * (number < date < string < array) and backend-neutral key ranges. The memory store uses them
 * to behave like IndexedDB; repos use them to build ranges without touching IDBKeyRange.
 */

/** @typedef {{ only?: any, lower?: any, upper?: any, lowerOpen?: boolean,
 *   upperOpen?: boolean }} KeyRange */

const TYPE_ORDER = { number: 1, date: 2, string: 3, array: 4 };

/** @returns {"number"|"date"|"string"|"array"|null} null when not a valid key */
function keyType(k) {
  if (typeof k === "number") return Number.isNaN(k) ? null : "number";
  if (typeof k === "string") return "string";
  if (k instanceof Date) return Number.isNaN(k.getTime()) ? null : "date";
  if (Array.isArray(k)) return k.every((x) => keyType(x) !== null) ? "array" : null;
  return null;
}

/** @returns {boolean} whether `k` is a valid IndexedDB key */
export const isValidKey = (k) => keyType(k) !== null;

/**
 * Compare two valid keys in IndexedDB order.
 * @returns {number} negative, 0 or positive
 */
export function compareKeys(a, b) {
  const ta = keyType(a);
  const tb = keyType(b);
  if (ta !== tb) return TYPE_ORDER[ta] - TYPE_ORDER[tb];
  if (ta === "array") {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const c = compareKeys(a[i], b[i]);
      if (c !== 0) return c;
    }
    return a.length - b.length;
  }
  const x = ta === "date" ? a.getTime() : a;
  const y = ta === "date" ? b.getTime() : b;
  return x < y ? -1 : x > y ? 1 : 0;
}

/**
 * Value of a key path on a record (string path or array of paths for compound keys).
 * @returns {any} the key, or undefined when any part is missing or invalid
 */
export function keyOf(record, keyPath) {
  if (Array.isArray(keyPath)) {
    const parts = keyPath.map((p) => keyOf(record, p));
    return parts.every((p) => p !== undefined) ? parts : undefined;
  }
  const v = keyPath.split(".").reduce((o, k) => (o == null ? undefined : o[k]), record);
  return isValidKey(v) ? v : undefined;
}

/** @returns {boolean} whether `key` lies in `range` (no range = everything) */
export function inRange(key, range) {
  if (!range) return true;
  if ("only" in range) return compareKeys(key, range.only) === 0;
  if (range.lower !== undefined) {
    const c = compareKeys(key, range.lower);
    if (c < 0 || (c === 0 && range.lowerOpen)) return false;
  }
  if (range.upper !== undefined) {
    const c = compareKeys(key, range.upper);
    if (c > 0 || (c === 0 && range.upperOpen)) return false;
  }
  return true;
}

/**
 * Range over compound keys starting with `prefix` (e.g. every [sessionId, start] of one
 * session). An empty array sorts after every number and string, so it closes the range.
 * @param {any[]} prefix
 * @returns {KeyRange}
 */
export const prefixRange = (prefix) => ({ lower: prefix, upper: [...prefix, []] });

/** Stable string form of a key, for Map lookups. */
export const keyString = (key) => JSON.stringify(key);
