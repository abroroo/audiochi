/**
 * Bus event type strings, in one place so every emitter and listener agrees (03, "Event bus").
 * Payloads are plain cloneable objects; their shapes are documented in 03 and 06.
 */

export const EVENTS = Object.freeze({
  SESSION_STATE: "session/state",
  SESSION_WARNING: "session/warning",
  CAPTURE_LEVEL: "capture/level",
  DETECT_WINDOW: "detect/window",
  EVENT_OPENED: "event/opened",
  EVENT_CLOSED: "event/closed",
  EPISODE_UPDATED: "episode/updated",
  MINUTE_CLOSED: "minute/closed",
  GAP_OPENED: "gap/opened",
  GAP_CLOSED: "gap/closed",
  CLIP_SAVED: "clip/saved",
  CLIP_SKIPPED: "clip/skipped",
  STORE_ERROR: "store/error",
  STORE_OK: "store/ok",
  LOG_ERROR: "log/error",
});

/** @returns {string[]} every known event type */
export function allEventTypes() {
  return Object.values(EVENTS);
}
