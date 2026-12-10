/**
 * Writes lastHeartbeatAt every session.heartbeatSec while a session is active, so launch
 * recovery can tell when a killed session really stopped. Write failures are reported, never
 * thrown into the timer.
 */

/**
 * @param {{ clock: any, config: any, write: (at: number) => any,
 *   onError?: (err: unknown) => void }} deps
 * @returns {{ start(): void, stop(): void, beat(): Promise<void>, running(): boolean }}
 */
export function createHeartbeat({ clock, config, write, onError = () => {} }) {
  const periodMs = config.session.heartbeatSec * 1000;
  let timer = null;

  async function beat() {
    try {
      await write(clock.now());
    } catch (err) {
      onError(err);
    }
  }

  function tick() {
    timer = clock.setTimeout(tick, periodMs);
    beat();
  }

  return {
    start() {
      if (timer !== null) clock.clearTimeout(timer);
      timer = clock.setTimeout(tick, periodMs);
    },
    stop() {
      if (timer !== null) clock.clearTimeout(timer);
      timer = null;
    },
    beat,
    running: () => timer !== null,
  };
}
