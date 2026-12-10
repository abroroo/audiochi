// True constants for the M0 overnight spike: store names, entry kinds, event types.
// Tunables stay out of here except the sample interval, which the spike fixes on purpose.

export const DB_NAME = "audiochi-sleep-spike";
export const DB_VERSION = 1;
export const SESSIONS_STORE = "sessions";
export const ENTRIES_STORE = "entries";

/** How often a status sample is written (ms). */
export const SAMPLE_INTERVAL_MS = 30_000;
/** A pause between samples longer than this many intervals counts as a gap. */
export const STALL_FACTOR = 2;
/** RMS at or below this dBFS is treated as a dead (flat) signal. */
export const FLAT_DBFS = -140;
/** Shorter sample periods with no worklet frames are not gaps (start-up, final stop tick). */
export const MIN_FRAME_WINDOW_MS = 3000;
/** A session found open on launch is charged at most this much "killed" gap time. */
export const MAX_ORPHAN_GAP_MS = 12 * 3600_000;

export const WORKLET_URL = "/worklets/sleep-spike-rms.js";
export const WORKLET_NAME = "sleep-spike-rms";

export const ENTRY = Object.freeze({ SAMPLE: "sample", EVENT: "event", GAP: "gap" });

export const EVT = Object.freeze({
  SESSION_START: "session/start",
  SESSION_STOP: "session/stop",
  SESSION_ORPHANED: "session/orphaned",
  TRACK_MUTE: "track/mute",
  TRACK_UNMUTE: "track/unmute",
  TRACK_ENDED: "track/ended",
  CTX_STATE: "ctx/statechange",
  VISIBILITY: "page/visibilitychange",
  PAGE_HIDE: "page/pagehide",
  PAGE_SHOW: "page/pageshow",
  PAGE_FREEZE: "page/freeze",
  PAGE_RESUME: "page/resume",
  DEVICE_CHANGE: "media/devicechange",
  WAKE_ACQUIRED: "wake/acquired",
  WAKE_RELEASE: "wake/release",
  WAKE_REFUSED: "wake/refused",
  BATTERY: "battery/change",
  RECOVER_TRY: "recover/try",
  RECOVER_RESUMED: "recover/ctx-resumed",
  RECOVER_MIC: "recover/mic-reopened",
  RECOVER_FAILED: "recover/failed",
  STALL: "sampler/stall",
  HACK_ON: "hack/on",
  HACK_FAILED: "hack/failed",
  STORE_ERROR: "store/error",
});

export const DEFAULT_FLAGS = Object.freeze({ silentAudioHack: false, videoKeepAwake: false });
