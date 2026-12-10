/**
 * One recording at a time across tabs. Web Locks (`ifAvailable`, held until release) where
 * available; otherwise a BroadcastChannel ping: a holder answers "busy" within the wait time.
 */

/**
 * @param {{ name: string, locks?: any, BroadcastChannelImpl?: any, clock: any,
 *   waitMs?: number }} deps
 * @returns {{ acquire(): Promise<boolean>, release(): Promise<void>, busy(): Promise<boolean> }}
 */
export function createSingleInstance({ name, locks, BroadcastChannelImpl, clock, waitMs = 300 }) {
  let releaseLock = null;
  let channel = null;
  let holding = false;

  const ask = () =>
    new Promise((resolve) => {
      if (!BroadcastChannelImpl) return resolve(false);
      const ch = new BroadcastChannelImpl(name);
      const timer = clock.setTimeout(() => (ch.close(), resolve(false)), waitMs);
      ch.onmessage = (e) => {
        if (e.data !== "busy") return;
        clock.clearTimeout(timer);
        ch.close();
        resolve(true);
      };
      ch.postMessage("ping");
    });

  return {
    async acquire() {
      if (holding) return true;
      if (locks) {
        return new Promise((resolve) => {
          locks
            .request(name, { ifAvailable: true }, (lock) => {
              if (!lock) return resolve(false);
              holding = true;
              resolve(true);
              return new Promise((r) => (releaseLock = r));
            })
            .catch(() => resolve(false));
        });
      }
      if (await ask()) return false;
      holding = true;
      if (BroadcastChannelImpl) {
        channel = new BroadcastChannelImpl(name);
        channel.onmessage = (e) => e.data === "ping" && channel.postMessage("busy");
      }
      return true;
    },
    async release() {
      holding = false;
      releaseLock?.();
      releaseLock = null;
      channel?.close();
      channel = null;
    },
    async busy() {
      if (holding) return false;
      if (locks?.query) {
        const { held = [] } = await locks.query();
        return held.some((l) => l.name === name);
      }
      return ask();
    },
  };
}
