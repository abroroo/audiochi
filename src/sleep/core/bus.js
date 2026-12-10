/**
 * Synchronous publish/subscribe. Handlers run in subscription order; a throwing handler never
 * stops the others and is reported as "log/error" so failures are visible, not swallowed.
 */
import { EVENTS } from "./events";

/**
 * @typedef {{ on(type: string, fn: Function): () => void,
 *   onAny(fn: (type: string, payload: any) => void): () => void,
 *   emit(type: string, payload?: any): void }} Bus
 */

/**
 * @param {{ onUnhandledError?: (err: unknown) => void }} [opts] called when a "log/error"
 *   handler itself throws (to avoid infinite recursion)
 * @returns {Bus}
 */
export function createBus({ onUnhandledError = () => {} } = {}) {
  /** @type {Map<string, Set<Function>>} */
  const handlers = new Map();
  /** @type {Set<Function>} */
  const anyHandlers = new Set();

  function report(type, err) {
    if (type === EVENTS.LOG_ERROR) {
      onUnhandledError(err);
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    emit(EVENTS.LOG_ERROR, { where: `bus:${type}`, message });
  }

  function emit(type, payload) {
    const set = handlers.get(type);
    if (set) {
      for (const fn of [...set]) {
        try {
          fn(payload);
        } catch (err) {
          report(type, err);
        }
      }
    }
    for (const fn of [...anyHandlers]) {
      try {
        fn(type, payload);
      } catch (err) {
        report(type, err);
      }
    }
  }

  function on(type, fn) {
    if (!handlers.has(type)) handlers.set(type, new Set());
    handlers.get(type).add(fn);
    return () => handlers.get(type)?.delete(fn);
  }

  function onAny(fn) {
    anyHandlers.add(fn);
    return () => anyHandlers.delete(fn);
  }

  return { on, onAny, emit };
}
