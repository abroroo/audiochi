/**
 * Named one-shot timers owned by the supervisor (recovery retry, wake-lock retry, planned end,
 * maximum duration), all on the injected clock so simulated nights can fast-forward them.
 */
import { SIGNALS as S } from "./names";

/**
 * @param {{ clock: any, config: any, signal: (type: string) => void }} deps
 */
export function createSessionTimers({ clock, config, signal }) {
  const ids = {};

  function clear(name) {
    if (ids[name] != null) clock.clearTimeout(ids[name]);
    delete ids[name];
  }

  function set(name, ms, fn) {
    clear(name);
    ids[name] = clock.setTimeout(
      () => {
        delete ids[name];
        fn();
      },
      Math.max(0, ms),
    );
  }

  return {
    set,
    clear,
    has: (name) => ids[name] != null,
    scheduleRetry: (ms) => set("retry", ms, () => signal(S.RETRY)),
    cancelRetry: () => clear("retry"),
    /** Planned end (if the user set one) and the session.maxHours safety stop. */
    startNight({ plannedEnd } = {}) {
      if (Number.isFinite(plannedEnd)) {
        set("planned", plannedEnd - clock.now(), () => signal(S.PLANNED_END));
      }
      set("max", config.session.maxHours * 3600e3, () => signal(S.MAX_DURATION));
    },
    clearAll: () => Object.keys(ids).forEach(clear),
  };
}
