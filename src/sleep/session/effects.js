/**
 * Effect runners for the supervisor. Each effect from the transitions table becomes real work
 * (open capture, write a gap, schedule a retry); async outcomes come back as signals.
 * Store failures are published as "store/error", never swallowed.
 */
import { EVENTS } from "../core/events";
import { storeErrorName } from "../core/errors";
import { runChecks } from "./checks";
import { createLifecycleEffects } from "./arming";
import { EFFECTS as E, SIGNALS as S } from "./names";

/** Publish a storage failure on the bus (the supervisor turns it into STORAGE_* signals). */
export function reportStoreError(bus, op, store, err) {
  bus.emit(EVENTS.STORE_ERROR, { op, store, error: storeErrorName(err) });
}

/** @param {any} core supervisor internals (see supervisor.js) */
export function createEffects(core) {
  const { deps, resources, gaps, heartbeat, watchdog, timers } = core;
  const { bus, clock, config, platform, store, log } = deps;
  const lastGood = () => watchdog.lastFrameAt() ?? resources.lastBlockAt() ?? clock.now();
  const sessionId = () => core.session()?.id;

  async function save(op, fn) {
    try {
      await fn();
    } catch (err) {
      log.error("store", `${op}: ${err?.message}`);
      reportStoreError(bus, op, "sessions", err);
    }
  }
  const life = createLifecycleEffects(core, { save, lastGood });

  function warn(code, detail) {
    core.warnings.push({ code, detail, at: clock.now() });
    bus.emit(EVENTS.SESSION_WARNING, { code, detail });
  }

  async function tryWake() {
    if (platform.keepAwake.held()) return true;
    const ok = await platform.keepAwake.acquire().catch(() => false);
    if (ok) core.signal(S.WAKE_HELD);
    return ok;
  }

  function wakeLoop() {
    if (timers.has("wake")) return;
    timers.set("wake", config.wake.retrySec * 1000, async () => {
      if (!(await tryWake()) && core.isActive()) wakeLoop();
    });
  }

  /** Resolved problems leave the list (plugged in again, wake lock back, audio back). */
  function clearWarnings({ codes }) {
    const gone = core.warnings.filter((w) => codes.includes(w.code));
    if (!gone.length) return;
    core.warnings = core.warnings.filter((w) => !codes.includes(w.code));
    gone.forEach((w) => bus.emit(EVENTS.SESSION_WARNING, { code: w.code, cleared: true }));
  }

  async function checks() {
    core.warnings = []; // a new checklist replaces the last one
    const r = await runChecks({ platform, storage: deps.storage });
    core.clipsOffTonight = !!r.clipsOff;
    if (r.ok) core.signal(S.CHECKS_DONE, { warnings: r.warnings });
    else core.signal(S.CHECKS_FAILED, { code: r.code });
  }

  const RUNNERS = {
    [E.RUN_CHECKS]: checks,
    [E.PUBLISH_WARNINGS]: ({ warnings }) => warnings.forEach((w) => warn(w)),
    [E.SHOW_FAILURE]: ({ code }) => core.setFailure(code),
    [E.ARM]: life.arm,
    [E.MARK_RECORDING]: () =>
      save("status", () => store.sessions.update(sessionId(), { status: "recording" })),
    [E.START_HEARTBEAT]: () => heartbeat.start(),
    [E.START_WATCHDOG]: () => watchdog.start(),
    [E.STOP_WATCHDOG]: () => watchdog.stop(),
    [E.START_TIMERS]: () => timers.startNight(core.options),
    // A continued (relaunched) night failing to re-arm is closed again, never deleted.
    [E.DELETE_SESSION]: () =>
      core.options.continueSession
        ? save("close", () => store.sessions.update(sessionId(), { status: "closed" }))
        : save("delete", () => store.sessions.remove(sessionId())),
    [E.RELEASE_ALL]: life.release,
    [E.OPEN_GAP]: ({ cause, detail }) => gaps.open(cause, lastGood(), detail),
    [E.CLOSE_GAP]: ({ cause }) => gaps.close(clock.now(), { cause }),
    [E.FLUSH_DETECTION]: () => resources.flushDetection(lastGood()),
    [E.STOP_CAPTURE]: () => resources.stopCapture(),
    [E.WARN]: ({ code, detail }) => warn(code, detail),
    [E.CLEAR_WARNINGS]: clearWarnings,
    [E.RECOVER]: life.recover,
    [E.RETRY_WAKE]: ({ periodic }) => (periodic ? wakeLoop() : tryWake()),
    [E.SCHEDULE_RETRY]: ({ delayMs }) => timers.scheduleRetry(delayMs),
    [E.CANCEL_RETRY]: () => timers.cancelRetry(),
    [E.DISABLE_CLIPS]: () => (core.clipsDisabled = true),
    [E.DRAIN]: life.drain,
    [E.FINALIZE]: life.finalize,
  };

  return {
    /** @returns {void|Promise<void>} */
    run(effect) {
      const fn = RUNNERS[effect.type];
      if (!fn) throw new Error(`no runner for effect ${effect.type}`);
      return fn(effect);
    },
    types: () => Object.keys(RUNNERS),
  };
}
