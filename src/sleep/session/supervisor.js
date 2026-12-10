/**
 * The session supervisor: the only module that changes session state. It feeds signals through
 * the pure transitions table one at a time (signals raised while handling one are queued, so
 * there is no re-entrancy), runs the resulting effects, and owns the session's resources.
 */
import { EVENTS } from "../core/events";
import { createIds } from "../core/ids";
import { createLog } from "../core/log";
import { initialCtx, next } from "./transitions";
import { ACTIVE_STATES, SIGNALS as S, STATES } from "./names";
import { createEffects, reportStoreError } from "./effects";
import { createSessionTimers } from "./timers";
import { subscribeSignals } from "./subscriptions";
import { createResources } from "./resources";
import { createGaps } from "./gaps";
import { createHeartbeat } from "./heartbeat";
import { createWatchdog, WATCHDOG_SIGNALS } from "./watchdog";

/**
 * @param {{ bus: any, clock: any, config: any, platform: any, store: any,
 *   makeClassifier: Function, makeCapture: Function, loadSpace?: Function, ids?: any,
 *   log?: any }} input
 */
export function createSupervisor(input) {
  const { bus, clock, config, platform, store } = input;
  const ids = input.ids || createIds({ clock });
  const log = input.log || createLog({ clock, capacity: config.log.capacity, bus });
  const deps = { ...input, ids, log };
  let name = STATES.IDLE;
  let ctx = initialCtx(config);
  let since = clock.now();
  let session = null;
  let failure = null;
  const queue = [];
  let busy = false;

  const signal = (type, payload = {}) => dispatch({ ...payload, type });
  const isActive = () => ACTIVE_STATES.includes(name);
  const write = (gap) =>
    Promise.resolve()
      .then(() => store.gaps.put(gap))
      .catch((err) => reportStoreError(bus, "gap", "gaps", err));
  const gaps = createGaps({ ids, bus, write });
  const watchdog = createWatchdog({ clock, config, onSignal: onWatchdog });
  const heartbeat = createHeartbeat({
    clock,
    config,
    write: (at) => store.sessions.update(session.id, { lastHeartbeatAt: at }),
    onError: (err) => reportStoreError(bus, "heartbeat", "sessions", err),
  });
  const resources = createResources({
    deps,
    signal,
    clipsDisabled: () => core.clipsDisabled,
    onLevel: (dbfs, at) => watchdog.frame(dbfs, at),
  });
  const timers = createSessionTimers({ clock, config, signal });
  const core = {
    deps,
    resources,
    gaps,
    heartbeat,
    watchdog,
    timers,
    signal,
    isActive,
    warnings: [],
    options: {},
    clipsDisabled: false,
    session: () => session,
    setSession: (rec) => (session = rec),
    setFailure: (code) => (failure = code),
  };
  const effects = createEffects(core);

  function onWatchdog(type, payload) {
    if (type !== WATCHDOG_SIGNALS.CLOCK_JUMP) return signal(type, payload);
    log.warn("watchdog", `clock jump of ${Math.round(payload.driftMs / 1000)} s`);
    if (session && isActive() && !gaps.current())
      gaps.record("suspended", payload.start, payload.end, "clockJump");
  }

  function step(event) {
    const r = next(name, event, ctx);
    ctx = r.ctx;
    if (r.ignored) return log.debug("supervisor", `ignored ${event.type} in ${name}`);
    const from = name;
    name = r.state;
    if (from !== name) {
      since = clock.now();
      log.info("supervisor", `${from} → ${name} (${event.type})`);
      bus.emit(EVENTS.SESSION_STATE, { from, to: name, reason: event.type, at: since });
    }
    for (const effect of r.effects) {
      try {
        const p = effects.run(effect);
        if (p && p.catch) p.catch((err) => log.error("effect", `${effect.type}: ${err?.message}`));
      } catch (err) {
        log.error("effect", `${effect.type}: ${err?.message}`);
      }
    }
  }

  function dispatch(event) {
    queue.push(event);
    if (busy) return;
    busy = true;
    try {
      while (queue.length) step(queue.shift());
    } finally {
      busy = false;
    }
  }

  const unsubscribe = subscribeSignals({ platform, bus, signal });

  return {
    check: () => signal(S.CHECK),
    start: (options = {}) => signal(S.START, { options }),
    pause: () => signal(S.PAUSE),
    resume: () => signal(S.RESUME),
    stop: () => signal(S.STOP),
    sessionId: () => session?.id ?? null,
    /** Inject a platform signal (tests, debug page). */
    signal,
    state: () => ({
      name,
      sessionId: session?.id ?? null,
      sessionStart: session?.start ?? null,
      nightOf: session?.nightOf ?? null,
      since,
      failure,
      warnings: [...core.warnings],
      gapOpen: gaps.current(),
      clipsDisabled: core.clipsDisabled,
      stats: resources.stats(),
    }),
    log,
    async dispose() {
      unsubscribe();
      heartbeat.stop();
      watchdog.stop();
      timers.clearAll();
      await resources.releaseAll();
      await platform.keepAwake.release().catch(() => {});
      await platform.singleInstance?.release();
    },
  };
}
