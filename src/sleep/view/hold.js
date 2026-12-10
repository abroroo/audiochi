/**
 * Stop needs a long press or a confirm (07 "Night screen"; 09 "Accidental Stop tap in the
 * dark"). Holding for ui.stopHoldMs confirms; a short tap (or a keyboard / screen-reader
 * activation) asks for a second tap within confirmMs. Pure reducer; the hook adds timers.
 */

export const HOLD_IDLE = Object.freeze({ phase: "idle", since: 0 });

/**
 * @param {{ phase: "idle"|"holding"|"confirming"|"done", since: number }} s
 * @param {{ type: "down"|"up"|"tap"|"tick"|"cancel", at: number }} e
 * @param {{ holdMs: number, confirmMs: number }} o
 */
export function holdReducer(s, e, { holdMs, confirmMs }) {
  if (s.phase === "done") return s;
  switch (e.type) {
    case "down":
      return s.phase === "confirming"
        ? { phase: "done", since: e.at }
        : { phase: "holding", since: e.at };
    case "up":
      if (s.phase !== "holding") return s;
      return e.at - s.since >= holdMs
        ? { phase: "done", since: e.at }
        : { phase: "confirming", since: e.at };
    case "tap":
      return s.phase === "confirming"
        ? { phase: "done", since: e.at }
        : { phase: "confirming", since: e.at };
    case "tick":
      if (s.phase === "holding" && e.at - s.since >= holdMs) return { phase: "done", since: e.at };
      if (s.phase === "confirming" && e.at - s.since >= confirmMs) return HOLD_IDLE;
      return s;
    case "cancel":
      return s.phase === "holding" ? HOLD_IDLE : s;
    default:
      return s;
  }
}

/** 0–1 fill of the hold ring. */
export const holdProgress = (s, now, holdMs) =>
  s.phase === "holding" ? Math.min(1, (now - s.since) / holdMs) : s.phase === "done" ? 1 : 0;

/** Button text and the live-region hint for each phase. */
export function holdLabel(phase) {
  if (phase === "confirming")
    return { text: "Tap again to stop", hint: "Tap Stop again to confirm." };
  if (phase === "holding") return { text: "Keep holding…", hint: "" };
  if (phase === "done") return { text: "Stopping…", hint: "Stopping and saving the night." };
  return { text: "Hold to stop", hint: "" };
}
