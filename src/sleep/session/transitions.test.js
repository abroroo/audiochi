/** @jest-environment node */
import { next, initialCtx, backoffMs, TRANSITION_ROWS } from "./transitions";
import { STATES as T, SIGNALS as S, EFFECTS as E, AUDIO_LOSS } from "./names";
import { makeConfig } from "../core/config";

const config = makeConfig();
const ctx = (extra = {}) => ({ ...initialCtx(config), ...extra });
const types = (r) => r.effects.map((e) => e.type);
const run = (state, event, c = ctx()) =>
  next(state, typeof event === "string" ? { type: event } : event, c);

describe("transitions: one test per row of the 04 table", () => {
  it.each([T.IDLE, T.STOPPED, T.FAILED])("%s + CHECK → checking", (from) => {
    const r = run(from, S.CHECK);
    expect([r.state, types(r)]).toEqual([T.CHECKING, [E.RUN_CHECKS]]);
  });

  it("checking + CHECKS_DONE → ready, publishing warnings", () => {
    const r = run(T.CHECKING, { type: S.CHECKS_DONE, warnings: ["notCharging"] });
    expect(r.state).toBe(T.READY);
    expect(r.effects).toEqual([{ type: E.PUBLISH_WARNINGS, warnings: ["notCharging"] }]);
  });

  it("checking + CHECKS_FAILED → failed with the reason", () => {
    const r = run(T.CHECKING, { type: S.CHECKS_FAILED, code: "unsupported" });
    expect(r).toMatchObject({
      state: T.FAILED,
      effects: [{ type: E.SHOW_FAILURE, code: "unsupported" }],
    });
  });

  it("ready + START → arming", () => {
    const r = run(T.READY, { type: S.START, options: { tags: ["x"] } });
    expect(r.state).toBe(T.ARMING);
    expect(r.effects).toEqual([{ type: E.ARM, resume: false, options: { tags: ["x"] } }]);
  });

  it("arming + ARMED → recording, starting heartbeat, watchdog and timers", () => {
    const r = run(T.ARMING, S.ARMED);
    expect(r.state).toBe(T.RECORDING);
    expect(types(r)).toEqual([
      E.MARK_RECORDING,
      E.START_HEARTBEAT,
      E.START_WATCHDOG,
      E.START_TIMERS,
    ]);
  });

  it("arming + ARM_FAILED → failed, deleting the empty session", () => {
    const r = run(T.ARMING, { type: S.ARM_FAILED, code: "permissionDenied" });
    expect(r.state).toBe(T.FAILED);
    expect(types(r)).toEqual([E.DELETE_SESSION, E.RELEASE_ALL, E.SHOW_FAILURE]);
  });

  it("recording + PAUSE → paused: gap, close events, stop capture", () => {
    const r = run(T.RECORDING, S.PAUSE);
    expect(r.state).toBe(T.PAUSED);
    expect(r.effects[0]).toEqual({ type: E.OPEN_GAP, cause: "paused" });
    expect(types(r)).toEqual([E.OPEN_GAP, E.FLUSH_DETECTION, E.STOP_WATCHDOG, E.STOP_CAPTURE]);
  });

  it("paused + RESUME → arming (same session), gap closes at ARMED", () => {
    const r = run(T.PAUSED, S.RESUME);
    expect(r).toMatchObject({ state: T.ARMING, effects: [{ type: E.ARM, resume: true }] });
    expect(r.ctx.resuming).toBe(true);
    const armed = run(T.ARMING, S.ARMED, r.ctx);
    expect(types(armed)).toEqual([E.MARK_RECORDING, E.CLOSE_GAP, E.START_WATCHDOG]);
    expect(armed.ctx.resuming).toBe(false);
  });

  it.each(Object.keys(AUDIO_LOSS))("recording + %s → interrupted with a gap", (sig) => {
    const r = run(T.RECORDING, sig);
    expect(r.state).toBe(T.INTERRUPTED);
    expect(types(r)).toEqual([E.OPEN_GAP, E.FLUSH_DETECTION, E.STOP_WATCHDOG, E.SCHEDULE_RETRY]);
    expect(r.effects[0].cause).toBe(AUDIO_LOSS[sig] || "unknown");
    expect(r.effects[3].delayMs).toBe(config.recovery.backoffMs);
  });

  it("no frames while hidden is a hidden gap", () => {
    const hidden = run(T.RECORDING, S.HIDDEN);
    expect(hidden).toMatchObject({
      state: T.RECORDING,
      effects: [{ type: E.WARN, code: "hidden" }],
    });
    expect(run(T.RECORDING, S.WATCHDOG_NO_FRAMES, hidden.ctx).effects[0].cause).toBe("hidden");
  });

  it("recording + VISIBLE retries the wake lock and clears the hidden warning", () => {
    expect(run(T.RECORDING, S.VISIBLE).effects).toEqual([
      { type: E.RETRY_WAKE },
      { type: E.CLEAR_WARNINGS, codes: ["hidden"] },
    ]);
  });

  it("recording + WAKE_HELD clears the wake-lock warnings", () => {
    expect(run(T.RECORDING, S.WAKE_HELD).effects).toEqual([
      { type: E.CLEAR_WARNINGS, codes: ["wakeLockLost", "wakeLockRefused", "noWakeLock"] },
    ]);
  });

  it("recording + DEVICE_CHANGED → recovering with a device gap", () => {
    const r = run(T.RECORDING, S.DEVICE_CHANGED);
    expect(r.state).toBe(T.RECOVERING);
    expect(r.effects[0]).toEqual({ type: E.OPEN_GAP, cause: "device" });
    expect(types(r)).toContain(E.RECOVER);
  });

  it("recording + WORKER_FAILED stays recording with a model gap; WORKER_OK closes it", () => {
    const r = run(T.RECORDING, S.WORKER_FAILED);
    expect(r).toMatchObject({
      state: T.RECORDING,
      effects: [{ type: E.OPEN_GAP, cause: "model" }],
    });
    expect(r.ctx.workerDown).toBe(true);
    const ok = run(T.RECORDING, S.WORKER_OK, r.ctx);
    expect(ok.effects).toEqual([{ type: E.CLOSE_GAP, cause: "model" }]);
    expect(ok.ctx.workerDown).toBe(false);
  });

  it.each([S.WAKE_LOST, S.WAKE_REFUSED])("recording + %s warns and retries periodically", (sig) => {
    const r = run(T.RECORDING, sig);
    expect(r.state).toBe(T.RECORDING);
    expect(r.effects[1]).toEqual({ type: E.RETRY_WAKE, periodic: true });
  });

  it.each([S.VISIBLE, S.PAGE_SHOW, S.TRACK_UNMUTED, S.CONTEXT_RUNNING, S.RETRY])(
    "interrupted + %s → recovering",
    (sig) => {
      const r = run(T.INTERRUPTED, sig);
      expect([r.state, types(r)]).toEqual([T.RECOVERING, [E.CANCEL_RETRY, E.RECOVER]]);
    },
  );

  it("recovering + RECOVERED → recording, closing the gap and resetting backoff", () => {
    const r = run(T.RECOVERING, S.RECOVERED, ctx({ attempts: 4 }));
    expect([r.state, types(r)]).toEqual([
      T.RECORDING,
      [E.CLOSE_GAP, E.START_WATCHDOG, E.CLEAR_WARNINGS],
    ]);
    expect(r.effects[2].codes).toEqual(["recoveryGaveUp", "resumeFailed"]);
    expect(r.ctx.attempts).toBe(0);
    const down = run(T.RECOVERING, S.RECOVERED, ctx({ workerDown: true }));
    expect(down.effects[2]).toEqual({ type: E.OPEN_GAP, cause: "model" });
  });

  it("recovering + RECOVERY_FAILED → interrupted with growing backoff, then gives up", () => {
    let c = ctx();
    const delays = [];
    for (let i = 0; i < config.recovery.maxAttempts; i++) {
      const r = run(T.RECOVERING, S.RECOVERY_FAILED, c);
      expect(r.state).toBe(T.INTERRUPTED);
      c = r.ctx;
      delays.push(r.effects[0].delayMs);
    }
    expect(delays.slice(0, 4)).toEqual([2000, 4000, 8000, 16000]);
    expect(delays.at(-2)).toBe(config.recovery.maxBackoffMs);
    expect(delays.at(-1)).toBeUndefined(); // last effect is the give-up warning
    expect(run(T.INTERRUPTED, S.VISIBLE, c).state).toBe(T.RECOVERING);
  });

  it.each([
    [S.STOP, "user"],
    [S.PLANNED_END, "planned"],
    [S.MAX_DURATION, "maxDuration"],
  ])("active + %s → stopping (%s)", (sig, reason) => {
    for (const from of [T.RECORDING, T.PAUSED, T.INTERRUPTED, T.RECOVERING]) {
      const r = run(from, sig);
      expect(r.state).toBe(T.STOPPING);
      expect(r.effects.at(-1)).toEqual({ type: E.DRAIN, endReason: reason });
    }
  });

  it("any active + STORAGE_FULL stays put and disables clips", () => {
    for (const from of [T.ARMING, T.RECORDING, T.PAUSED, T.INTERRUPTED, T.RECOVERING]) {
      const r = run(from, S.STORAGE_FULL);
      expect([r.state, types(r)]).toEqual([from, [E.WARN, E.DISABLE_CLIPS]]);
    }
  });

  it("STORAGE_ERROR × maxConsecutiveErrors stops with endReason storage", () => {
    let c = ctx();
    let r;
    for (let i = 0; i < config.store.maxConsecutiveErrors; i++) {
      r = run(T.RECORDING, S.STORAGE_ERROR, c);
      c = r.ctx;
    }
    expect(r.state).toBe(T.STOPPING);
    expect(r.effects.at(-1)).toEqual({ type: E.DRAIN, endReason: "storage" });
    expect(run(T.ARMING, S.STORAGE_ERROR, c).state).toBe(T.ARMING);
  });

  it("stopping + DRAINED → stopped and finalizes", () => {
    expect(types(run(T.STOPPING, S.DRAINED))).toEqual([E.FINALIZE]);
    expect(run(T.STOPPING, S.DRAINED).state).toBe(T.STOPPED);
  });

  it("recording + POWER_CHANGED: warns when unplugged, stops when the battery is low", () => {
    expect(run(T.RECORDING, { type: S.POWER_CHANGED, charging: true }).effects).toEqual([
      { type: E.CLEAR_WARNINGS, codes: ["notCharging"] },
    ]);
    expect(run(T.RECORDING, { type: S.POWER_CHANGED, charging: null }).effects).toEqual([]);
    const warn = run(T.RECORDING, { type: S.POWER_CHANGED, charging: false, level: 0.5 });
    expect(warn).toMatchObject({
      state: T.RECORDING,
      effects: [{ type: E.WARN, code: "notCharging" }],
    });
    const low = run(T.RECORDING, { type: S.POWER_CHANGED, charging: false, level: 0.04 });
    expect(low.state).toBe(T.STOPPING);
    expect(low.effects.at(-1)).toEqual({ type: E.DRAIN, endReason: "battery" });
  });
});

describe("transitions: extras", () => {
  it("ignores unlisted pairs", () => {
    const r = run(T.IDLE, S.STOP);
    expect(r).toMatchObject({ state: T.IDLE, effects: [], ignored: true });
    expect(run(T.STOPPED, S.WATCHDOG_FLAT).ignored).toBe(true);
  });

  it("a failed resume goes to interrupted, keeping the session", () => {
    const r = run(T.ARMING, { type: S.ARM_FAILED, code: "noInput" }, ctx({ resuming: true }));
    expect(r.state).toBe(T.INTERRUPTED);
    expect(types(r)).toEqual([E.WARN, E.SCHEDULE_RETRY]);
  });

  it("remembers visibility and worker health in every state", () => {
    expect(run(T.PAUSED, S.HIDDEN).ctx.hidden).toBe(true);
    expect(run(T.INTERRUPTED, S.WORKER_FAILED).ctx.workerDown).toBe(true);
  });

  it("backoff doubles up to the cap", () => {
    expect([1, 2, 3].map((n) => backoffMs(config, n))).toEqual([1000, 2000, 4000]);
    expect(backoffMs(config, 30)).toBe(config.recovery.maxBackoffMs);
  });

  it("every row uses known states and signals", () => {
    const states = Object.values(T);
    for (const [from, sigs] of TRANSITION_ROWS) {
      from.forEach((s) => expect(states).toContain(s));
      sigs.forEach((s) => expect(S[s]).toBe(s));
    }
  });
});
