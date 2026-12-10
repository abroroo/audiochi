// Append-only log for one session: samples, lifecycle events and gaps, each with a timestamp.
// Write failures are counted and reported, never thrown at the caller (a lost log line must
// not stop the night), and a short in-memory tail feeds the live debug view.
import { ENTRY } from "./constants";

/**
 * @param {{ store: import("./memoryStore").SpikeStore, clock: import("./clock").Clock,
 *   sessionId: string, tailSize?: number, onError?: (err: unknown) => void }} deps
 */
export function createJournal({ store, clock, sessionId, tailSize = 40, onError }) {
  /** @type {object[]} */
  const tail = [];
  let errors = 0;
  let writes = 0;

  /** @param {object} entry @returns {Promise<boolean>} true when stored */
  async function write(entry) {
    const record = { sessionId, t: clock.now(), ...entry };
    tail.push(record);
    if (tail.length > tailSize) tail.shift();
    try {
      await store.addEntry(record);
      writes += 1;
      return true;
    } catch (err) {
      errors += 1;
      onError?.(err);
      return false;
    }
  }

  return {
    /**
     * @param {string} type one of EVT
     * @param {object} [detail]
     */
    event: (type, detail = {}) => write({ kind: ENTRY.EVENT, type, ...detail }),
    /** @param {object} sample fields from collectSample */
    sample: (sample) => write({ kind: ENTRY.SAMPLE, ...sample }),
    /**
     * @param {number} start @param {number} end @param {string} cause
     * @param {string} [detail]
     */
    gap: (start, end, cause, detail) => write({ kind: ENTRY.GAP, start, end, cause, detail }),
    /** @returns {{ writes: number, errors: number, tail: object[] }} */
    stats: () => ({ writes, errors, tail: tail.slice() }),
  };
}
