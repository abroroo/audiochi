// Real wall clock with timer hooks, so every module can take a fake clock in tests.

/**
 * @typedef {{ now(): number, setInterval(fn: () => void, ms: number): any,
 *   clearInterval(id: any): void, setTimeout(fn: () => void, ms: number): any,
 *   clearTimeout(id: any): void }} Clock
 */

/** @returns {Clock} the browser/Node clock. */
export function createRealClock() {
  return {
    now: () => Date.now(),
    setInterval: (fn, ms) => setInterval(fn, ms),
    clearInterval: (id) => clearInterval(id),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
  };
}
