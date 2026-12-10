/**
 * Night screen model (07 "Night screen"): one status line, elapsed and current time, the
 * warnings that matter tonight, which buttons exist, and the burn-in shift.
 */
import { STATES } from "../session/names";
import { warningCopy } from "./copy";
import { fmtClock, fmtElapsed } from "./format";

const NIGHT_CODES = [
  "notCharging",
  "wakeLockLost",
  "wakeLockRefused",
  "hidden",
  "storageFull",
  "storageError",
  "recoveryGaveUp",
  "resumeFailed",
  "batteryLow",
];

/**
 * Text offset for OLED burn-in: a new position every ui.shiftMin minutes, cycling through
 * eight points within ±ui.shiftPx. Deterministic, so a re-render never jumps.
 * @returns {{ x: number, y: number }}
 */
export function burnInOffset(now, { shiftMin, shiftPx }) {
  const step = Math.floor(now / (shiftMin * 60000));
  const pts = [
    [0, 0],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
    [0, 1],
    [1, 0],
    [0, -1],
  ];
  const [x, y] = pts[((step % 8) + 8) % 8];
  return { x: x * shiftPx, y: y * shiftPx };
}

/**
 * @param {{ st: any, now: number, tz: string, config: any }} input  st = supervisor state()
 */
export function nightView({ st, now, tz, config }) {
  const name = st.name;
  // the 1 Hz clock can lag a state change by up to a second: never show "-1 min"
  const inState = Math.max(0, now - st.since);
  const warnings = st.warnings
    .filter((w) => NIGHT_CODES.includes(w.code))
    .filter((w, i, all) => all.findIndex((x) => x.code === w.code) === i)
    .map((w) => warningCopy(w.code));
  const base = {
    mode: name,
    tone: "rec",
    elapsed: fmtElapsed(st.sessionStart ? now - st.sessionStart : 0),
    clock: fmtClock(now, tz),
    warnings,
    canPause: name === STATES.RECORDING,
    canResume: name === STATES.PAUSED,
    canStop: name !== STATES.STOPPING,
    tapToResume: false,
    offset: burnInOffset(now, config.ui),
  };
  switch (name) {
    case STATES.ARMING:
      return {
        ...base,
        tone: "dim",
        status: inState > config.ui.slowArmMs ? "Starting… loading the sound model" : "Starting…",
      };
    case STATES.PAUSED:
      return { ...base, tone: "dim", status: `Paused · ${Math.floor(inState / 60000)} min` };
    case STATES.INTERRUPTED:
    case STATES.RECOVERING:
      return {
        ...base,
        tone: "amber",
        status: `Microphone interrupted · retrying (${fmtClock(st.since, tz)})`,
        tapToResume: true,
      };
    case STATES.STOPPING:
      return { ...base, tone: "dim", status: "Saving…" };
    default:
      return { ...base, status: "Recording" };
  }
}

/** Polite live-region text for state changes (07 "Accessibility"). */
export function announce(prev, next) {
  if (prev === next) return null;
  if (next === STATES.INTERRUPTED) return "Microphone interrupted. Retrying.";
  if (next === STATES.RECORDING && [STATES.RECOVERING, STATES.INTERRUPTED].includes(prev)) {
    return "Recording again.";
  }
  if (next === STATES.RECORDING) return "Recording.";
  if (next === STATES.PAUSED) return "Paused.";
  if (next === STATES.STOPPING) return "Saving the night.";
  return null;
}
