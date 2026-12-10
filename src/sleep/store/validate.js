/**
 * Minimal shape checks per store. A corrupt record (bad shape) is skipped with a diagnostics
 * entry instead of crashing a report (09, "Corrupt record"); import uses the same checks.
 */

const str = (v) => typeof v === "string" && v.length > 0;
const num = (v) => Number.isFinite(v);
const numOrNull = (v) => v === null || num(v);

const VALIDATORS = {
  sessions: (r) =>
    str(r.id) &&
    num(r.start) &&
    numOrNull(r.end) &&
    ["arming", "recording", "closed"].includes(r.status),
  events: (r) => str(r.id) && str(r.sessionId) && num(r.start) && num(r.end) && str(r.cls),
  episodes: (r) => str(r.id) && str(r.sessionId) && num(r.start),
  gaps: (r) => str(r.id) && str(r.sessionId) && num(r.start) && numOrNull(r.end) && str(r.cause),
  minutes: (r) => str(r.sessionId) && num(r.t),
  clips: (r) => str(r.id) && str(r.sessionId) && num(r.start),
  labels: (r) => str(r.eventId) && str(r.verdict),
  tags: (r) => str(r.id) && str(r.name),
  settings: (r) => str(r.key),
};

/** @returns {boolean} whether `rec` has the minimal shape of a `store` record */
export function isValid(store, rec) {
  if (!rec || typeof rec !== "object" || Array.isArray(rec)) return false;
  const check = VALIDATORS[store];
  return !check || check(rec);
}

/**
 * @param {string} store
 * @param {object[]} rows
 * @param {any} [log]
 * @returns {object[]} the valid rows
 */
export function keepValid(store, rows, log) {
  const out = rows.filter((r) => isValid(store, r));
  if (out.length < rows.length) {
    log?.warn("store", `skipped ${rows.length - out.length} corrupt ${store} record(s)`);
  }
  return out;
}
