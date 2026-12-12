/**
 * Wires the detection stages for one session: block → level → floor/onsets → window → gate →
 * classify (async, worker) → scores → label map → smoother → hysteresis → events/episodes,
 * and feeds the injected minute aggregator. Windows are processed strictly in order even though
 * the model answers asynchronously; skipped windows hold the previous scores.
 */
import { EVENTS } from "../core/events";
import { createLevelMeter } from "../capture/levelMeter";
import { createNoiseFloor } from "./noiseFloor";
import { createOnsetDetector, createOnsetLog } from "./onsets";
import { createWindower } from "./windower";
import { computeScores } from "./scores";
import { createLabelMap } from "./labelMap";
import { createSmoother } from "./smoother";
import { createHysteresis } from "./hysteresis";
import { createEventStage } from "./eventStage";
import { createWindowQueue } from "./windowQueue";

/**
 * @param {{ config: any, bus: any, ids: any, sessionId: string, meta: any, space?: any,
 *   classify: (pcm: Float32Array) => Promise<any>, pool: any, log?: any,
 *   aggregator: ReturnType<typeof import("../analytics/minuteAggregator").createMinuteAggregator>
 * }} deps
 */
export function createPipeline(deps) {
  const { config, bus, meta, space = null, classify, pool, aggregator } = deps;
  const meter = createLevelMeter({ bus, config });
  const floor = createNoiseFloor(config);
  const onsets = createOnsetDetector(config);
  const onsetLog = createOnsetLog(config.detect.onset.logCapacity);
  const windower = createWindower({ config, pool });
  const labelMap = createLabelMap(config, meta.labels);
  if (labelMap.missing.length) deps.log?.warn("pipeline", `unmapped labels: ${labelMap.missing}`);
  const classes = labelMap.classes;
  const smoother = createSmoother(config, classes);
  const hysteresis = createHysteresis(config, classes);
  const events = createEventStage({ ...deps, onsetLog });
  const half = (config.detect.smooth.size - 1) / 2;
  const zeros = Object.fromEntries(classes.map((c) => [c, 0]));
  const blockMs = config.capture.blockMs;
  let held = { ...zeros };
  let delay = []; // processed windows waiting to be the smoother's centre
  let lastBlockAt = null;
  const stats = { windows: 0, classified: 0, skipped: 0, unknown: 0 };

  function release(r) {
    const buf = r?.buffer || r?.window;
    if (buf) pool.release(buf);
  }

  function score(entry) {
    const r = entry.result;
    if (!entry.cut.classify) return { scores: zeros, label: "quiet", p: 0, unknown: false };
    release(r);
    if (!r || r.skipped) {
      stats.skipped++;
      return { scores: held, label: "skipped", p: 0, unknown: false, skipped: true };
    }
    const s = computeScores(r, meta, space);
    const m = labelMap.map(s, {});
    held = m.scores;
    stats.classified++;
    if (s.unknown) stats.unknown++;
    return { scores: m.scores, label: m.top, p: m.p, unknown: s.unknown, classified: true };
  }

  const queue = createWindowQueue({ classify, release, process, log: deps.log });

  function process(entry) {
    const { cut } = entry;
    const s = score(entry);
    stats.windows++;
    bus.emit(EVENTS.DETECT_WINDOW, {
      at: cut.end,
      label: s.label,
      p: s.p,
      snrDb: cut.snrDb,
      unknown: s.unknown,
      quiet: !cut.classify,
    });
    delay.push({ cut, s });
    advance(smoother.push(s.scores));
  }

  function advance(smoothed) {
    if (delay.length <= half) return;
    const { cut, s } = delay.shift();
    const hy = hysteresis.push(smoothed);
    const mid = (cut.start + cut.end) / 2;
    aggregator.pushWindow({
      at: mid,
      classified: !!s.classified,
      unknown: s.unknown,
      skipped: !!s.skipped,
      activeCls: hy.cls,
      snrDb: cut.snrDb,
    });
    events.push({
      start: cut.start,
      end: cut.end,
      cls: hy.cls,
      p: hy.p,
      snrDb: cut.snrDb,
      dbfs: cut.levelDb,
      unknown: s.unknown,
    });
    aggregator.closeUpTo(cut.start);
  }

  return {
    /**
     * @param {{ pcm: Float32Array, at: number }} block
     * @returns {number} the block level in dBFS (for the watchdog)
     */
    pushBlock({ pcm, at }) {
      lastBlockAt = at;
      const dbfs = meter.push(pcm, at);
      const { floorDb } = floor.push(dbfs);
      const onset = onsets.push(dbfs, floorDb, at - blockMs);
      if (onset !== null) onsetLog.add(onset);
      aggregator.pushBlock({ at, dbfs, floorDb, pcm });
      const cut = windower.push(pcm, at, dbfs, floorDb);
      if (cut) queue.push(cut);
      return dbfs;
    },
    /**
     * End the current audio segment (pause, interruption, stop): drop windows still waiting
     * for the model, drain the smoother, close open events at `at` (the last good frame).
     */
    flush(at = lastBlockAt, { final = false } = {}) {
      queue.cancel();
      for (let i = 0; i < half; i++) advance(smoother.push(zeros));
      delay = [];
      events.flush(at ?? -Infinity, { final });
      smoother.reset();
      hysteresis.reset();
      windower.reset();
      onsets.reset();
      held = { ...zeros };
      if (final) aggregator.flush();
    },
    lastBlockAt: () => lastBlockAt,
    stats: () => ({ ...stats, ...events.stats(), pool: pool.stats?.() }),
  };
}
