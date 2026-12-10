/**
 * Stable content hash of a config. Key order never changes the hash, so a session's stored
 * configHash identifies exactly which rules produced its numbers.
 */

/**
 * JSON with object keys sorted at every level.
 * @param {any} value
 * @returns {string}
 */
export function stableStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(",")}}`;
}

/**
 * Two independent 32-bit FNV-1a passes joined into 16 hex characters (collision odds are
 * irrelevant at a handful of config versions; this is an identity tag, not security).
 * @param {string} text
 * @returns {string}
 */
export function fnv64(text) {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x01000193 + 2) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/**
 * @param {object} config config content (without version/hash fields)
 * @returns {string} 16 hex characters
 */
export function hashConfig(config) {
  return fnv64(stableStringify(config));
}
