/** @jest-environment node */
import { makeConfig, DEFAULTS, CONFIG_VERSION } from "./index";
import { checkValue } from "./schema";
import { hashConfig, stableStringify } from "./hash";

describe("makeConfig", () => {
  it("returns frozen defaults with version and hash", () => {
    const cfg = makeConfig();
    expect(cfg.version).toBe(CONFIG_VERSION);
    expect(cfg.hash).toMatch(/^[0-9a-f]{16}$/);
    expect(cfg.detect.hopSec).toBe(1);
    expect(Object.isFrozen(cfg.events.snore)).toBe(true);
    expect(cfg.warnings).toEqual([]);
  });

  it("covers every key of the 05 parameter table", () => {
    const cfg = makeConfig();
    const keys = [
      "capture.modelRate",
      "capture.blockMs",
      "detect.windowSec",
      "detect.floor.percentile",
      "detect.gate.levelStat",
      "detect.smooth.size",
      "labels.unknownOverrideP",
      "events.cough.mergeGapSec",
      "events.bandsSnrDb",
      "episodes.periodMaxSec",
      "metrics.snoreRequiresEpisode",
      "feedback.minSim",
      "clips.quota.talk",
      "clips.reviewSlots",
      "retention.clipDays",
      "worker.restartBackoffMs",
      "watchdog.clockJumpSec",
      "recovery.maxAttempts",
      "wake.retrySec",
      "session.minMinutes",
      "power.stopBelowPct",
      "store.maxConsecutiveErrors",
      "session.nightCutHour",
      "retention.maxClipMb",
      "store.noClipsBelowMb",
      "report.floorShiftDb",
      "analytics.napEndHour",
      "trends.bootstrapIters",
      "platform.videoKeepAwake",
      "ui.shiftMin",
    ];
    for (const k of keys) {
      expect(k.split(".").reduce((o, p) => o[p], cfg)).not.toBeUndefined();
    }
    expect(cfg.retention.recordDays).toBeNull();
  });

  it("applies valid overrides and drops invalid ones with a log entry", () => {
    const warn = jest.fn();
    const cfg = makeConfig(
      {
        detect: { hopSec: 0.5, smooth: { size: 4 }, gate: { levelStat: "loudest" } },
        events: { snore: { onP: 0.7 } },
        nope: 1,
        clips: { keepTalk: "yes" },
      },
      { log: { warn } },
    );
    expect(cfg.detect.hopSec).toBe(0.5);
    expect(cfg.events.snore.onP).toBe(0.7);
    expect(cfg.detect.smooth.size).toBe(3);
    expect(cfg.detect.gate.levelStat).toBe("p90");
    expect(cfg.clips.keepTalk).toBe(true); // D26: on by default
    expect(cfg.warnings.map((w) => w.path).sort()).toEqual(
      ["clips.keepTalk", "detect.gate.levelStat", "detect.smooth.size", "nope"].sort(),
    );
    expect(warn).toHaveBeenCalledTimes(4);
  });

  it("restores defaults when cross-key rules break", () => {
    const cfg = makeConfig({ events: { cough: { offP: 0.9 } } });
    expect(cfg.events.cough.offP).toBe(DEFAULTS.events.cough.offP);
    expect(cfg.warnings[0].reason).toMatch(/offP > onP/);
  });

  it("accepts a new label map and a number for the nullable recordDays", () => {
    const cfg = makeConfig({ labels: { map: { snore: ["snoring"], dog: ["dog"] } } });
    expect(cfg.labels.map.dog).toEqual(["dog"]);
    expect(makeConfig({ retention: { recordDays: 90 } }).retention.recordDays).toBe(90);
    expect(makeConfig({ labels: { map: { x: [1] } } }).warnings).toHaveLength(1);
  });

  it("does not let callers mutate DEFAULTS through the config", () => {
    makeConfig({ events: { bandsSnrDb: [1, 2, 3] } });
    expect(DEFAULTS.events.bandsSnrDb).toEqual([10, 20, 30]);
  });

  it("rejects non-object overrides", () => {
    expect(makeConfig("x").warnings).toHaveLength(1);
  });
});

describe("hash", () => {
  it("ignores key order and changes with content", () => {
    expect(stableStringify({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe('{"a":[2,{"c":2,"d":1}],"b":1}');
    expect(hashConfig({ a: 1, b: 2 })).toBe(hashConfig({ b: 2, a: 1 }));
    expect(hashConfig({ a: 1 })).not.toBe(hashConfig({ a: 2 }));
    expect(makeConfig({ detect: { hopSec: 0.5 } }).hash).not.toBe(makeConfig().hash);
  });
});

describe("checkValue", () => {
  it("enforces type, finiteness, ranges and odd", () => {
    expect(checkValue("detect.hopSec", "1", 1)).toMatch(/expected number/);
    expect(checkValue("detect.hopSec", NaN, 1)).toMatch(/finite/);
    expect(checkValue("detect.hopSec", 0, 1)).toMatch(/below/);
    expect(checkValue("detect.floor.percentile", 101, 20)).toMatch(/above/);
    expect(checkValue("detect.smooth.size", 2, 3)).toMatch(/odd/);
    expect(checkValue("clips.quota.snore", 1.5, 12)).toMatch(/integer/);
    expect(checkValue("events.bandsSnrDb", ["a"], [10])).toMatch(/array/);
    expect(checkValue("x.y", 1, undefined)).toBe("unknown key");
    expect(checkValue("detect.hopSec", 2, 1)).toBeNull();
  });
});
