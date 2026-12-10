/**
 * Transition rows for everything that goes wrong in a night (04): audio loss, hidden page,
 * device change, worker death, wake lock, recovery with backoff, storage, power.
 */
import { ACTIVE_STATES, AUDIO_LOSS, EFFECTS as E, SIGNALS as S, STATES as T } from "./names";
import { RUNNING, audioBack, backoffMs, drain, fx } from "./rowHelpers";

const lostAudio = (s, e, c) => ({
  to: T.INTERRUPTED,
  effects: [
    fx(E.OPEN_GAP, {
      cause: AUDIO_LOSS[e.type] || (c.hidden ? "hidden" : "unknown"),
      detail: e.type,
    }),
    fx(E.FLUSH_DETECTION),
    fx(E.STOP_WATCHDOG),
    fx(E.SCHEDULE_RETRY, { delayMs: backoffMs(c.config, 1) }),
  ],
});

const recoveryFailed = (s, e, c) => {
  const attempts = c.attempts + 1;
  const more = attempts < c.config.recovery.maxAttempts;
  return {
    to: T.INTERRUPTED,
    ctx: { ...c, attempts },
    effects: more
      ? [fx(E.SCHEDULE_RETRY, { delayMs: backoffMs(c.config, attempts + 1) })]
      : [fx(E.WARN, { code: "recoveryGaveUp" })],
  };
};

const storageError = (s, e, c) => {
  const storageErrors = c.storageErrors + 1;
  const giveUp = storageErrors >= c.config.store.maxConsecutiveErrors && RUNNING.includes(s);
  return giveUp
    ? { to: T.STOPPING, effects: drain("storage"), ctx: { ...c, storageErrors } }
    : { to: s, effects: [fx(E.WARN, { code: "storageError" })], ctx: { ...c, storageErrors } };
};

const clear = (...codes) => fx(E.CLEAR_WARNINGS, { codes });

const power = (s, e, c) => {
  if (e.charging === true) return { to: s, effects: [clear("notCharging")] };
  if (e.charging !== false) return { to: s, effects: [] };
  const low = Number.isFinite(e.level) && e.level * 100 < c.config.power.stopBelowPct;
  return low
    ? { to: T.STOPPING, effects: [fx(E.WARN, { code: "batteryLow" }), ...drain("battery")] }
    : { to: s, effects: [fx(E.WARN, { code: "notCharging" })] };
};

const stay = (effects) => (s) => ({ to: s, effects });
const REC = [T.RECORDING];

export const FAULT_ROWS = [
  [REC, Object.keys(AUDIO_LOSS), lostAudio],
  [REC, [S.HIDDEN], stay([fx(E.WARN, { code: "hidden" })])],
  [REC, [S.VISIBLE], stay([fx(E.RETRY_WAKE), clear("hidden")])],
  [REC, [S.WAKE_HELD], stay([clear("wakeLockLost", "wakeLockRefused", "noWakeLock")])],
  [
    REC,
    [S.DEVICE_CHANGED],
    () => ({
      to: T.RECOVERING,
      effects: [
        fx(E.OPEN_GAP, { cause: "device" }),
        fx(E.FLUSH_DETECTION),
        fx(E.STOP_WATCHDOG),
        fx(E.RECOVER),
      ],
    }),
  ],
  [REC, [S.WORKER_FAILED], stay([fx(E.OPEN_GAP, { cause: "model" })])],
  [REC, [S.WORKER_OK], stay([fx(E.CLOSE_GAP, { cause: "model" })])],
  [
    REC,
    [S.WAKE_LOST, S.WAKE_REFUSED],
    (s, e) => ({
      to: s,
      effects: [
        fx(E.WARN, { code: e.type === S.WAKE_LOST ? "wakeLockLost" : "wakeLockRefused" }),
        fx(E.RETRY_WAKE, { periodic: true }),
      ],
    }),
  ],
  [
    [T.INTERRUPTED],
    [S.VISIBLE, S.PAGE_SHOW, S.TRACK_UNMUTED, S.CONTEXT_RUNNING, S.RETRY],
    () => ({ to: T.RECOVERING, effects: [fx(E.CANCEL_RETRY), fx(E.RECOVER)] }),
  ],
  [
    [T.RECOVERING],
    [S.RECOVERED],
    (s, e, c) => ({
      to: T.RECORDING,
      effects: [...audioBack(c), clear("recoveryGaveUp", "resumeFailed")],
      ctx: { ...c, attempts: 0 },
    }),
  ],
  [[T.RECOVERING], [S.RECOVERY_FAILED], recoveryFailed],
  [
    ACTIVE_STATES,
    [S.STORAGE_FULL],
    stay([fx(E.WARN, { code: "storageFull" }), fx(E.DISABLE_CLIPS)]),
  ],
  [ACTIVE_STATES, [S.STORAGE_ERROR], storageError],
  [
    ACTIVE_STATES,
    [S.STORAGE_OK],
    (s, e, c) => ({ to: s, effects: [clear("storageError")], ctx: { ...c, storageErrors: 0 } }),
  ],
  [REC, [S.POWER_CHANGED], power],
];
