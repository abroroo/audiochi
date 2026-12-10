// Manual clock for tests: time only moves when advance() is called.

/**
 * @param {number} [start]
 * @returns {import("../clock").Clock & { advance(ms: number): void, set(t: number): void }}
 */
export function createFakeClock(start = 1_700_000_000_000) {
  let t = start;
  let nextId = 1;
  /** @type {Map<number, { fn: () => void, ms: number, due: number, repeat: boolean }>} */
  const timers = new Map();
  const add = (fn, ms, repeat) => {
    const id = nextId++;
    timers.set(id, { fn, ms, due: t + ms, repeat });
    return id;
  };
  return {
    now: () => t,
    setInterval: (fn, ms) => add(fn, ms, true),
    clearInterval: (id) => timers.delete(id),
    setTimeout: (fn, ms) => add(fn, ms, false),
    clearTimeout: (id) => timers.delete(id),
    advance(ms) {
      const end = t + ms;
      for (;;) {
        let next = null;
        for (const [id, timer] of timers) {
          if (timer.due <= end && (!next || timer.due < next[1].due)) next = [id, timer];
        }
        if (!next) break;
        const [id, timer] = next;
        t = timer.due;
        if (timer.repeat) timer.due += timer.ms;
        else timers.delete(id);
        timer.fn();
      }
      t = end;
    },
    /** Jump the wall clock without firing timers (simulates a frozen page). */
    set(value) {
      t = value;
    },
  };
}
