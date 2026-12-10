/**
 * Commands the night screen sends besides start/pause/stop: continue a killed night, take the
 * wake lock again on a tap ("Screen may lock — tap to keep awake"), and a tap on the amber
 * "interrupted" line, which counts as the page coming back (a user gesture also helps iOS
 * resume audio). Outcomes reach the supervisor as signals, as everywhere else.
 */
import { EVENTS } from "../core/events";
import { SIGNALS as S, STATES } from "./names";

/**
 * @param {{ supervisor: any, recovery: any, keepAwake: any, bus: any, log?: any }} deps
 */
export function createSessionControls({ supervisor, recovery, keepAwake, bus, log }) {
  /** Run the checks unless already `ready`. @returns {Promise<boolean>} ready */
  function ensureReady() {
    if (supervisor.state().name === STATES.READY) return Promise.resolve(true);
    return new Promise((resolve) => {
      const off = bus.on(EVENTS.SESSION_STATE, ({ to }) => {
        if (to !== STATES.READY && to !== STATES.FAILED) return;
        off();
        resolve(to === STATES.READY);
      });
      supervisor.check();
    });
  }

  return {
    /**
     * "Continue last night": run the checks, re-open the killed session, start it.
     * @returns {Promise<boolean>} false when the checks failed (the failure is shown)
     */
    async continueNight(sessionId) {
      if (!(await ensureReady())) return false;
      const rec = await recovery.resume(sessionId);
      supervisor.start({ continueSession: rec });
      return true;
    },
    /** @returns {Promise<boolean>} whether the wake lock is held now */
    async keepAwake() {
      const ok = await keepAwake.acquire().catch(() => false);
      if (ok) supervisor.signal(S.WAKE_HELD);
      log?.info("controls", `wake lock on tap: ${ok ? "held" : "refused"}`);
      return ok;
    },
    /** A tap while interrupted: try to recover now. */
    nudge: () => supervisor.signal(S.VISIBLE),
  };
}
