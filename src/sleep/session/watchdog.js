/**
 * Watchdog on the injected clock (never requestAnimationFrame, which stops when hidden):
 * no frames for watchdog.noFramesSec, a flat (all-zero) signal for flatSec, and a wall-clock
 * jump against the monotonic clock (a frozen page thawing) larger than clockJumpSec.
 * Each condition fires once until frames show it cleared.
 */

export const WATCHDOG_SIGNALS = Object.freeze({
  NO_FRAMES: "WATCHDOG_NO_FRAMES",
  FLAT: "WATCHDOG_FLAT",
  CLOCK_JUMP: "CLOCK_JUMP",
});

/**
 * @param {{ clock: any, config: any, onSignal: (type: string, payload: object) => void }} deps
 * @returns {{ start(): void, stop(): void, frame(dbfs: number, at: number): void,
 *   lastFrameAt(): number|null, running(): boolean }}
 */
export function createWatchdog({ clock, config, onSignal }) {
  const { noFramesSec, flatSec, flatDbfs, clockJumpSec, checkMs } = config.watchdog;
  let timer = null;
  let lastFrameMono = 0;
  let lastFrameAt = null;
  let flatSince = null;
  let firedNoFrames = false;
  let firedFlat = false;
  let lastWall = 0;
  let lastMono = 0;
  let generation = 0; // a stop/start inside onSignal must not leave two check loops running

  function check(gen) {
    if (gen !== generation) return;
    const mono = clock.monotonic();
    const wall = clock.now();
    const drift = wall - lastWall - (mono - lastMono);
    if (Math.abs(drift) > clockJumpSec * 1000) {
      // Nothing ran between the last check and now: that wall-clock span is the gap.
      onSignal(WATCHDOG_SIGNALS.CLOCK_JUMP, { start: lastWall, end: wall, driftMs: drift });
    }
    lastWall = wall;
    lastMono = mono;
    if (!firedNoFrames && mono - lastFrameMono > noFramesSec * 1000) {
      firedNoFrames = true;
      onSignal(WATCHDOG_SIGNALS.NO_FRAMES, { lastFrameAt });
    }
    if (!firedFlat && flatSince !== null && mono - flatSince >= flatSec * 1000) {
      firedFlat = true;
      onSignal(WATCHDOG_SIGNALS.FLAT, { lastFrameAt });
    }
    if (gen === generation && timer !== null) timer = clock.setTimeout(() => check(gen), checkMs);
  }

  return {
    start() {
      if (timer !== null) clock.clearTimeout(timer);
      lastFrameMono = lastMono = clock.monotonic();
      lastWall = clock.now();
      flatSince = null;
      firedNoFrames = firedFlat = false;
      const gen = ++generation;
      timer = clock.setTimeout(() => check(gen), checkMs);
    },
    stop() {
      if (timer !== null) clock.clearTimeout(timer);
      timer = null;
      generation++;
    },
    /** Record one block: its level (dBFS) and its wall time. */
    frame(dbfs, at) {
      const mono = clock.monotonic();
      lastFrameMono = mono;
      lastFrameAt = at;
      firedNoFrames = false;
      if (dbfs <= flatDbfs) {
        if (flatSince === null) flatSince = mono;
      } else {
        flatSince = null;
        firedFlat = false;
      }
    },
    lastFrameAt: () => lastFrameAt,
    running: () => timer !== null,
  };
}
