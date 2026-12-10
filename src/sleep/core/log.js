/**
 * Capped diagnostics log. Keeps the last N entries in a ring so an 8-hour night cannot grow
 * memory, and errors are always forwarded to the bus as "log/error".
 */
import { EVENTS } from "./events";

/** @typedef {"debug"|"info"|"warn"|"error"} Level */
/** @typedef {{ seq: number, at: number, level: Level, where: string, message: string,
 *   data?: any }} LogEntry */

/**
 * @param {{ clock: { now(): number }, capacity: number, bus?: { emit: Function },
 *   onEntry?: (entry: LogEntry) => void }} deps  onEntry: persist entries (store/repos/logs)
 * @returns {{ debug: Function, info: Function, warn: Function, error: Function,
 *   entries(): LogEntry[], size(): number }}
 */
export function createLog({ clock, capacity, bus, onEntry }) {
  if (!(capacity > 0)) throw new RangeError("log capacity must be > 0");
  /** @type {LogEntry[]} */
  const ring = new Array(capacity);
  let seq = 0;

  function write(level, where, message, data) {
    const entry = { seq, at: clock.now(), level, where, message };
    if (data !== undefined) entry.data = data;
    ring[seq % capacity] = entry;
    seq++;
    if (level === "error" && bus) bus.emit(EVENTS.LOG_ERROR, { where, message });
    onEntry?.(entry);
    return entry;
  }

  return {
    debug: (where, message, data) => write("debug", where, message, data),
    info: (where, message, data) => write("info", where, message, data),
    warn: (where, message, data) => write("warn", where, message, data),
    error: (where, message, data) => write("error", where, message, data),
    /** Entries oldest first. */
    entries() {
      const n = Math.min(seq, capacity);
      const out = [];
      for (let i = seq - n; i < seq; i++) out.push(ring[i % capacity]);
      return out;
    },
    size: () => Math.min(seq, capacity),
  };
}
