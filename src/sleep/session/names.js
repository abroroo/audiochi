/**
 * Names shared by the supervisor's state machine (04): states, input signals, effect types.
 * One file so the transitions table, the effect runners and the tests use identical strings.
 */

const freeze = (names) => Object.freeze(Object.fromEntries(names.map((n) => [n, n])));

export const STATES = Object.freeze({
  IDLE: "idle",
  CHECKING: "checking",
  READY: "ready",
  ARMING: "arming",
  RECORDING: "recording",
  PAUSED: "paused",
  INTERRUPTED: "interrupted",
  RECOVERING: "recovering",
  STOPPING: "stopping",
  STOPPED: "stopped",
  FAILED: "failed",
});

export const SIGNALS = freeze([
  "CHECK",
  "START",
  "PAUSE",
  "RESUME",
  "STOP",
  "CHECKS_DONE",
  "CHECKS_FAILED",
  "ARMED",
  "ARM_FAILED",
  "TRACK_MUTED",
  "TRACK_UNMUTED",
  "TRACK_ENDED",
  "CONTEXT_SUSPENDED",
  "CONTEXT_INTERRUPTED",
  "CONTEXT_RUNNING",
  "HIDDEN",
  "VISIBLE",
  "PAGE_SHOW",
  "PAGE_HIDE",
  "WAKE_LOST",
  "WAKE_HELD",
  "WAKE_REFUSED",
  "DEVICE_CHANGED",
  "WATCHDOG_NO_FRAMES",
  "WATCHDOG_FLAT",
  "WORKER_FAILED",
  "WORKER_OK",
  "RECOVERED",
  "RECOVERY_FAILED",
  "RETRY",
  "STORAGE_FULL",
  "STORAGE_ERROR",
  "STORAGE_OK",
  "POWER_CHANGED",
  "PLANNED_END",
  "MAX_DURATION",
  "DRAINED",
]);

export const EFFECTS = freeze([
  "RUN_CHECKS",
  "PUBLISH_WARNINGS",
  "SHOW_FAILURE",
  "ARM",
  "MARK_RECORDING",
  "START_HEARTBEAT",
  "START_WATCHDOG",
  "STOP_WATCHDOG",
  "START_TIMERS",
  "DELETE_SESSION",
  "RELEASE_ALL",
  "OPEN_GAP",
  "CLOSE_GAP",
  "FLUSH_DETECTION",
  "STOP_CAPTURE",
  "WARN",
  "CLEAR_WARNINGS",
  "RECOVER",
  "RETRY_WAKE",
  "SCHEDULE_RETRY",
  "CANCEL_RETRY",
  "DISABLE_CLIPS",
  "DRAIN",
  "FINALIZE",
]);

/** States in which a session exists and resources may be held. */
export const ACTIVE_STATES = Object.freeze([
  STATES.ARMING,
  STATES.RECORDING,
  STATES.PAUSED,
  STATES.INTERRUPTED,
  STATES.RECOVERING,
]);

/** Signals meaning "audio stopped reaching the pipeline", with the gap cause each implies. */
export const AUDIO_LOSS = Object.freeze({
  TRACK_MUTED: "muted",
  TRACK_ENDED: "ended",
  CONTEXT_SUSPENDED: "suspended",
  CONTEXT_INTERRUPTED: "suspended",
  WATCHDOG_NO_FRAMES: null, // "hidden" when the page is hidden, else "unknown"
  WATCHDOG_FLAT: "muted",
});
