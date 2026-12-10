/**
 * Range and enum rules for config overrides, by dotted path ("*" matches any one key). Types
 * come from the defaults themselves; these add bounds on top (see schema.js).
 */

const pct = { min: 0, max: 100 };
const positive = { min: 0, exclusiveMin: true };
const nonNegative = { min: 0 };
const prob = { min: 0, max: 1 };
const hour = { min: 0, max: 23, integer: true };
const count = { min: 0, integer: true };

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
  "clips.reviewSlots": count,
  "clips.reviewMaxP": prob,
  "clips.reviewMinUnknown": prob,
  "clips.ringSlackSec": nonNegative,
  "retention.maxClipMb": nonNegative,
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
  "store.batchMs": { min: 100 },
  "store.maxQueue": { min: 1, integer: true },
  "store.logCapacity": { min: 10, integer: true },
  "store.logLevel": { oneOf: ["debug", "info", "warn", "error"] },
  "store.exportPageSize": { min: 1, integer: true },
  "report.lowCoveragePct": pct,
  "ui.levelHz": positive,
  "log.capacity": { min: 10, integer: true },
};
