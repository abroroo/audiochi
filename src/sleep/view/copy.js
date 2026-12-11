/**
 * Words for warnings and failures (07 "ready with warnings", "failed"; 09). Wellness framing
 * only (01 "Wording rules"). Each warning says what is wrong and how to fix it.
 */

/**
 * Shown on first run, in the report footer and in settings (01 "Wording rules"). It avoids
 * naming conditions or "breathing pauses", per the wellness-only rule.
 */
export const DISCLAIMER =
  "This app logs sounds for personal insight only. It is not a medical device and cannot " +
  "diagnose or rule out any condition. Loudness is an estimate. If you have loud snoring " +
  "with gasping or choking, or you are very sleepy during the day, talk to a doctor.";

/** @typedef {{ text: string, fix?: string, tone: "warn"|"info"|"bad", action?: string }} Copy */

/** @type {Record<string, Copy>} */
export const WARNINGS = {
  notCharging: { text: "Not charging", fix: "Plug in the phone for the night.", tone: "warn" },
  noWakeLock: {
    text: "Screen may lock",
    fix: "Set Auto-Lock to Never (iPhone: Settings → Display & Brightness).",
    tone: "warn",
  },
  wakeLockLost: {
    text: "Screen may lock",
    fix: "Tap to keep awake.",
    tone: "warn",
    action: "wake",
  },
  wakeLockRefused: {
    text: "Screen may lock",
    fix: "Tap to keep awake. Low Power Mode may stop recording.",
    tone: "warn",
    action: "wake",
  },
  otherTab: {
    text: "A night is already being recorded in another tab or window of this app.",
    tone: "bad",
  },
  notInstalled: {
    text: "Running in a browser tab",
    fix: "Add to Home Screen so your nights are kept and the screen stays on.",
    tone: "info",
  },
  notInstalledIos: {
    text: "Running in a Safari tab",
    fix: "Open Sleep from your Home Screen icon. A Safari tab keeps separate data.",
    tone: "info",
  },
  notPersisted: {
    text: "Storage may be cleared by the browser",
    fix: "Export your data now and then (Settings).",
    tone: "info",
  },
  storageLow: { text: "Low storage", fix: "Free some space on the phone.", tone: "warn" },
  storageNoClips: { text: "Low storage: clips off tonight", fix: "Free some space.", tone: "warn" },
  storageFull: { text: "Storage full: no more clips tonight", tone: "warn" },
  storageError: { text: "Saving is failing, retrying", tone: "warn" },
  storageUpdated: {
    text: "Updated in another window",
    fix: "Reload this page.",
    tone: "bad",
    action: "reload",
  },
  hidden: { text: "App in background", fix: "Keep it open on screen.", tone: "warn" },
  recoveryGaveUp: {
    text: "Microphone stopped",
    fix: "Tap to try again.",
    tone: "bad",
    action: "resume",
  },
  resumeFailed: { text: "Could not restart the microphone", fix: "Tap to retry.", tone: "bad" },
  batteryLow: { text: "Battery low: stopping and saving", tone: "bad" },
};

/** @returns {Copy & { code: string }} */
export const warningCopy = (code) => ({
  code,
  ...(WARNINGS[code] || { text: code, tone: "info" }),
});

/** @typedef {{ title: string, body: string, action: "retry"|"reload"|"settings" }} Failure */

/** @type {Record<string, Failure>} */
export const FAILURES = {
  unsupported: {
    title: "This browser can't record a night",
    body: "It is missing a feature the app needs. Use a current Safari or Chrome.",
    action: "retry",
  },
  permissionDenied: {
    title: "Microphone is blocked",
    body: "Allow the microphone for this site, then try again.",
    action: "retry",
  },
  noInput: { title: "No microphone found", body: "Check the phone's microphone.", action: "retry" },
  captureFailed: {
    title: "The microphone did not start",
    body: "Close the app fully and open it again.",
    action: "retry",
  },
  modelLoadFailed: {
    title: "The sound model did not load",
    body: "It needs internet once to download. Connect and try again.",
    action: "retry",
  },
  storage: {
    title: "Storage is not available",
    body: "The app could not open its database. Private browsing may block it.",
    action: "reload",
  },
  otherInstance: {
    title: "Already recording elsewhere",
    body: "A night is being recorded in another tab or window of this app.",
    action: "retry",
  },
};

/** @returns {Failure & { code: string }} */
export const failureCopy = (code) => ({
  code,
  ...(FAILURES[code] || { title: "Could not start", body: String(code || ""), action: "retry" }),
});

/** Gap causes in plain words (report data-quality box). */
export const GAP_CAUSES = {
  paused: "Paused",
  muted: "Microphone busy (call, alarm or another app)",
  ended: "Microphone stopped",
  suspended: "Audio paused by the phone",
  hidden: "App in background",
  device: "Microphone changed",
  model: "Sound model restarting",
  storage: "Storage problem",
  killed: "App was closed",
  unknown: "Not listening (unknown)",
};
