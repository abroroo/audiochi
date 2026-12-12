/**
 * Every tunable default of the sleep engine (table in docs/sleep/05). Code never hard-codes
 * these; it reads the frozen config made by makeConfig. Changing a value means a version bump.
 */

export const CONFIG_VERSION = "1.3.0"; // 1.3.0: per-minute spectrum (landscape, D38)

const eventClass = (onP, offP, minSec, mergeGapSec) => ({ onP, offP, minSec, mergeGapSec });

export const DEFAULTS = {
  model: {
    metadataUrl: "/models/audiochi-esc50.json",
    dir: "/models",
    spaceUrl: "/models/audiochi-esc50.space.json",
  },
  capture: {
    modelRate: 16000,
    blockMs: 100,
    constraints: { autoGainControl: false, noiseSuppression: false, echoCancellation: false },
    workletUrl: "/worklets/sleep-capture.js",
    poolSize: 8,
    reanchorMs: 2000,
  },
  detect: {
    windowSec: 2,
    hopSec: 1,
    floor: { percentile: 20, windowMin: 10, binDb: 0.5, warmupSec: 60, minDb: -140, maxDb: 0 },
    gate: { snrDb: 6, minDbfs: -85, levelStat: "p90", sampleQuietEvery: 30 },
    smooth: { size: 3 },
    onset: { riseDb: 6, fallDb: 3, minIntervalSec: 1, logCapacity: 1024 },
  },
  labels: {
    map: {
      snore: ["snoring"],
      cough: ["coughing"],
      breathing: ["breathing"],
      alarm: ["clock alarm"],
      talk: [],
    },
    classes: ["snore", "cough", "talk", "breathing", "alarm", "other"],
    talkFromSpeech: true,
    unknownOverrideP: 0.8,
    priority: ["alarm", "talk", "cough", "snore", "breathing", "other"],
  },
  events: {
    snore: eventClass(0.6, 0.4, 1, 1.5),
    cough: eventClass(0.6, 0.4, 0.5, 2),
    talk: eventClass(0.6, 0.4, 1, 2),
    alarm: eventClass(0.6, 0.4, 2, 3),
    breathing: eventClass(0.6, 0.4, 2, 2),
    other: eventClass(0.6, 0.4, 1, 2),
    maxSec: 600,
    bandsSnrDb: [10, 20, 30],
  },
  episodes: { minEvents: 3, windowSec: 60, periodMinSec: 2, periodMaxSec: 8, closeAfterSec: 120 },
  metrics: { snoreRequiresEpisode: true },
  feedback: { minLabels: 5, marginSim: 0.05, minSim: 0.6 },
  clips: {
    preRollSec: 2,
    postRollSec: 1,
    maxSec: 10,
    maxPerNight: 30,
    quota: { snore: 12, cough: 6, other: 6, alarm: 2, breathing: 2, talk: 4 },
    reviewSlots: 4,
    reviewMaxP: 0.7,
    reviewMinUnknown: 0.5,
    ringSlackSec: 2,
    episodeBonus: 0.2,
    keepTalk: true, // D26: Adam keeps talk clips; onboarding asks partners first
    format: "wav",
  },
  retention: { clipDays: 30, maxClipMb: 300, recordDays: null },
  worker: {
    timeoutMs: 4000,
    loadTimeoutMs: 30000,
    restartBackoffMs: [1000, 5000, 30000],
    ortWasmPaths: "/ort/",
  },
  watchdog: { noFramesSec: 5, flatSec: 20, flatDbfs: -140, clockJumpSec: 60, checkMs: 1000 },
  recovery: { backoffMs: 1000, maxBackoffMs: 60000, maxAttempts: 20 },
  wake: { retrySec: 60 },
  session: {
    heartbeatSec: 30,
    resumeWindowMin: 90,
    morningHour: 6,
    maxHours: 14,
    minMinutes: 15,
    nightCutHour: 12,
    lockName: "audiochi-sleep-session",
  },
  power: { stopBelowPct: 5 },
  store: {
    batchMs: 10000,
    batchMax: 200,
    maxConsecutiveErrors: 5,
    minFreeMb: 200,
    noClipsBelowMb: 50,
    maxQueue: 5000,
    logCapacity: 2000,
    logLevel: "info",
    exportPageSize: 500,
  },
  sw: { url: "/sleep-sw.js", scope: "/sleep" },
  report: { lowCoveragePct: 80, floorShiftDb: 15 },
  analytics: { napStartHour: 10, napEndHour: 18 },
  trends: {
    minNights: 3,
    minNightsPerArm: 5,
    rangeDays: 30,
    rollingNights: 7,
    heatmapStartHour: 21,
    heatmapEndHour: 9,
    bootstrapIters: 2000,
  },
  platform: { silentAudioHack: false, videoKeepAwake: false },
  // Night landscape (D38): a per-minute mean log-mel profile, one frame every `everyBlocks`
  landscape: { bands: 32, nFft: 512, fMin: 50, fMax: 7600, everyBlocks: 10, minDb: -100, maxDb: 0 },
  ui: { levelHz: 4, shiftMin: 5, shiftPx: 6, stopHoldMs: 1500, slowArmMs: 3000 },
  log: { capacity: 2000 },
};
