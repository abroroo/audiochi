/**
 * Time source. Engine modules never read Date.now() or performance.now() directly, so a fake
 * clock can fast-forward a whole night in a test and jump wall time to simulate freezes.
 */

/**
 * @typedef {{ now(): number, monotonic(): number,
 *   setTimeout(fn: Function, ms: number): any, clearTimeout(id: any): void }} Clock
 */

/**
 * Real clock backed by the host timers.
 * @param {typeof globalThis} [g] host global (injected for tests)
 * @returns {Clock}
 */
export function createClock(g = globalThis) {
  const perf = g.performance;
  return {
    now: () => Date.now(),
    monotonic: () => (perf ? perf.now() : Date.now()),
    setTimeout: (fn, ms) => g.setTimeout(fn, ms),
    clearTimeout: (id) => g.clearTimeout(id),
  };
}

/**
 * Deterministic clock for tests. Timers fire in time order while advancing.
 * `jumpWall` moves wall time only (a frozen page thawing, or a DST change of the display zone).
 * @param {{ now?: number, monotonic?: number }} [start]
 * @returns {Clock & { advance(ms: number): void, advanceAsync(ms: number): Promise<void>,
 *   jumpWall(ms: number): void, pending(): number }}
 */
export function createFakeClock({ now = 0, monotonic = 0 } = {}) {
  let wall = now;
  let mono = monotonic;
  let seq = 0;
  /** @type {{ id: number, at: number, fn: Function }[]} sorted by at, then id */
  let timers = [];

  function insert(timer) {
    let i = timers.length;
    while (i > 0 && timers[i - 1].at > timer.at) i--;
    timers.splice(i, 0, timer);
  }

  function step(target) {
    if (timers.length === 0 || timers[0].at > target) return false;
    const t = timers.shift();
    wall += t.at - mono;
    mono = t.at;
    t.fn();
    return true;
  }

  function finish(target) {
    wall += target - mono;
    mono = target;
  }

  return {
    now: () => wall,
    monotonic: () => mono,
    setTimeout(fn, ms) {
      const id = ++seq;
      insert({ id, at: mono + Math.max(0, ms || 0), fn });
      return id;
    },
    clearTimeout(id) {
      timers = timers.filter((t) => t.id !== id);
    },
    advance(ms) {
      const target = mono + ms;
      while (step(target));
      finish(target);
    },
    /** Like advance, but lets promise callbacks run after every timer. */
    async advanceAsync(ms) {
      const target = mono + ms;
      await flushMicrotasks();
      while (step(target)) await flushMicrotasks();
      finish(target);
      await flushMicrotasks();
    },
    jumpWall(ms) {
      wall += ms;
    },
    pending: () => timers.length,
  };
}

/** Let queued promise reactions run (several hops deep). */
export async function flushMicrotasks(depth = 12) {
  for (let i = 0; i < depth; i++) await Promise.resolve();
}
