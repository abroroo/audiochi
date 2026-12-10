// Runs a callback every interval and notices stalls: when the page was frozen or throttled the
// next tick arrives late, and the missed span is reported so the report can mark it as a gap.

/**
 * @param {{ clock: import("./clock").Clock, intervalMs: number, stallFactor: number,
 *   tick: (now: number) => Promise<void> | void,
 *   onStall: (from: number, to: number) => void,
 *   onError?: (err: unknown) => void }} deps
 */
export function createSampler({ clock, intervalMs, stallFactor, tick, onStall, onError }) {
  let timer = null;
  /** @type {number|null} */
  let last = null;
  let running = false;

  async function run() {
    if (running) return; // previous tick still writing; skip rather than pile up
    running = true;
    const now = clock.now();
    try {
      if (last !== null && now - last > intervalMs * stallFactor) onStall(last, now);
      last = now;
      await tick(now);
    } catch (err) {
      onError?.(err);
    } finally {
      running = false;
    }
  }

  return {
    /** Starts ticking; the first tick runs immediately. */
    start() {
      if (timer !== null) return;
      last = null;
      timer = clock.setInterval(run, intervalMs);
      return run();
    },
    /** Runs a tick now (e.g. on pageshow), with the same stall check. */
    tickNow: run,
    stop() {
      if (timer !== null) clock.clearInterval(timer);
      timer = null;
    },
  };
}
