/**
 * Validation for config overrides. Types come from the defaults themselves (an override must
 * have the same type as the default it replaces); RULES adds ranges and enums on top.
 * Invalid overrides are dropped with a reason, never thrown, so a bad setting cannot crash a night.
 */

const pct = { min: 0, max: 100 };
const positive = { min: 0, exclusiveMin: true };
const nonNegative = { min: 0 };
const prob = { min: 0, max: 1 };
const hour = { min: 0, max: 23, integer: true };
const count = { min: 0, integer: true };

/** Range and enum rules by dotted path. "*" matches any one key. */
export const RULES = {
  "capture.modelRate": { min: 8000, max: 48000, integer: true },
  "capture.blockMs": { min: 10, max: 1000 },
  "capture.poolSize": { min: 2, integer: true },
  "detect.windowSec": positive,
  "detect.hopSec": positive,
  "detect.floor.percentile": pct,
  "detect.floor.windowMin": { min: 1, integer: true },
  "detect.floor.binDb": positive,
  "detect.floor.warmupSec": nonNegative,
  "detect.gate.snrDb": nonNegative,
  "detect.gate.minDbfs": { min: -160, max: 0 },
  "detect.gate.levelStat": { oneOf: ["p90", "max", "mean"] },
  "detect.gate.sampleQuietEvery": { min: 0, integer: true },
  "detect.smooth.size": { min: 1, max: 15, integer: true, odd: true },
  "detect.onset.minIntervalSec": nonNegative,
  "labels.unknownOverrideP": prob,
  "events.*.onP": prob,
  "events.*.offP": prob,
  "events.*.minSec": nonNegative,
  "events.*.mergeGapSec": nonNegative,
  "events.maxSec": positive,
  "episodes.minEvents": { min: 1, integer: true },
  "episodes.windowSec": positive,
  "episodes.closeAfterSec": positive,
  "feedback.minLabels": count,
  "feedback.marginSim": { min: -1, max: 1 },
  "feedback.minSim": { min: -1, max: 1 },
  "clips.maxSec": positive,
  "clips.maxPerNight": count,
  "clips.quota.*": count,
  "clips.format": { oneOf: ["wav"] },
  "retention.clipDays": { min: 1, integer: true },
  "worker.timeoutMs": { min: 100 },
  "watchdog.noFramesSec": positive,
  "watchdog.flatSec": positive,
  "watchdog.clockJumpSec": positive,
  "watchdog.checkMs": { min: 50 },
  "recovery.backoffMs": { min: 10 },
  "recovery.maxBackoffMs": { min: 10 },
  "recovery.maxAttempts": count,
  "session.heartbeatSec": positive,
  "session.morningHour": hour,
  "session.nightCutHour": hour,
  "session.maxHours": positive,
  "power.stopBelowPct": pct,
  "store.batchMax": { min: 1, integer: true },
  "report.lowCoveragePct": pct,
  "ui.levelHz": positive,
  "log.capacity": { min: 10, integer: true },
};

/** Paths whose value is free-form data (validated structurally, not against the default). */
export const OPEN_PATHS = ["labels.map"];

function ruleFor(path) {
  if (RULES[path]) return RULES[path];
  const parts = path.split(".");
  for (let i = 0; i < parts.length; i++) {
    const wild = [...parts.slice(0, i), "*", ...parts.slice(i + 1)].join(".");
    if (RULES[wild]) return RULES[wild];
  }
  return null;
}

/** @returns {string|null} type name used for comparison */
function typeOf(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
}

/**
 * Check one leaf override against its default and rules.
 * @param {string} path dotted path
 * @param {any} value override value
 * @param {any} fallback default value at that path (undefined when the key is unknown)
 * @returns {string|null} reason it is invalid, or null when valid
 */
export function checkValue(path, value, fallback) {
  if (fallback === undefined) return "unknown key";
  const want = typeOf(fallback);
  const got = typeOf(value);
  const nullable = want === "null" || path === "retention.recordDays";
  if (!(got === want || (nullable && (got === "null" || got === "number")))) {
    return `expected ${want}, got ${got}`;
  }
  if (got === "number" && !Number.isFinite(value)) return "not a finite number";
  if (got === "array" && fallback.length && value.some((x) => typeOf(x) !== typeOf(fallback[0]))) {
    return "array items have the wrong type";
  }
  const rule = ruleFor(path);
  if (!rule) return null;
  if (rule.oneOf) return rule.oneOf.includes(value) ? null : "not allowed";
  if (got !== "number") return null;
  if (rule.integer && !Number.isInteger(value)) return "must be an integer";
  if (rule.odd && value % 2 !== 1) return "must be odd";
  if (rule.min !== undefined && (rule.exclusiveMin ? value <= rule.min : value < rule.min)) {
    return `below ${rule.min}`;
  }
  if (rule.max !== undefined && value > rule.max) return `above ${rule.max}`;
  return null;
}

/**
 * Validate a label map: { [bedroomClass]: string[] }.
 * @returns {string|null}
 */
export function checkLabelMap(map) {
  if (typeOf(map) !== "object") return "expected object";
  for (const [k, v] of Object.entries(map)) {
    if (!Array.isArray(v) || v.some((s) => typeof s !== "string")) return `bad entry ${k}`;
  }
  return null;
}

/**
 * Rules that relate two keys. Each returns a reason when the merged config breaks it, and the
 * paths to restore to their defaults.
 * @type {{ paths: (cfg: any) => string[], check: (cfg: any) => string|null }[]}
 */
export const CROSS_RULES = [
  ...["snore", "cough", "talk", "alarm", "breathing", "other"].map((c) => ({
    paths: () => [`events.${c}.onP`, `events.${c}.offP`],
    check: (cfg) => (cfg.events[c].offP > cfg.events[c].onP ? `events.${c}: offP > onP` : null),
  })),
  {
    paths: () => ["recovery.backoffMs", "recovery.maxBackoffMs"],
    check: (cfg) =>
      cfg.recovery.maxBackoffMs < cfg.recovery.backoffMs ? "maxBackoffMs < backoffMs" : null,
  },
  {
    paths: () => ["detect.windowSec", "detect.hopSec"],
    check: (cfg) => (cfg.detect.hopSec > cfg.detect.windowSec ? "hopSec > windowSec" : null),
  },
];
