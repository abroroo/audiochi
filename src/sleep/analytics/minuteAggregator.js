/**
 * Live per-minute records (06 MinuteRecord). Blocks give level statistics and covered time
 * (seconds with audio, so gaps are excluded by construction); windows give class seconds and
 * model counts; event onsets give counts. A minute is emitted once no later data can reach it.
 */
import { createHistogram } from "../detect/histogram";
import { bandOf, emptyBands } from "../detect/bands";
import { createSpectrumMeter } from "../detect/spectrum";
import { encodeSpectrum } from "./spectrum";

const MINUTE = 60000;
const round1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : null);

/**
 * @param {{ config: any, sessionId: string, onMinute: (m: object) => void }} deps
 * @returns {{ pushBlock(b: { at: number, dbfs: number, floorDb: number,
 *     pcm?: Float32Array }): void,
 *   pushWindow(w: { at: number, classified: boolean, unknown: boolean, skipped: boolean,
 *     activeCls: string|null, snrDb: number }): void,
 *   pushEventOpen(cls: string, at: number): void, closeUpTo(t: number): void, flush(): void }}
 */
export function createMinuteAggregator({ config, sessionId, onMinute }) {
  const { minDb, maxDb, binDb } = config.detect.floor;
  const blockSec = config.capture.blockMs / 1000;
  const hopSec = config.detect.hopSec;
  const classes = config.labels.classes;
  const edges = config.events.bandsSnrDb;
  /** @type {Map<number, any>} */
  const open = new Map();
  const spareHists = [];
  // per-minute spectrum (D38): one frame every `everyBlocks` blocks, mean dB per band
  const land = config.landscape;
  const meter = land?.bands
    ? createSpectrumMeter({ sampleRate: config.capture.modelRate, ...land })
    : null;
  let tick = 0;

  function acc(at) {
    const t = Math.floor(at / MINUTE) * MINUTE;
    let a = open.get(t);
    if (!a) {
      const hist = spareHists.pop() || createHistogram({ minDb, maxDb, binDb });
      a = {
        t,
        blocks: 0,
        energy: 0,
        maxDb: -Infinity,
        floorDb: NaN,
        hist,
        windows: 0,
        windowsClassified: 0,
        windowsUnknown: 0,
        windowsSkipped: 0,
        secondsByClass: Object.fromEntries(classes.map((c) => [c, 0])),
        eventsByClass: Object.fromEntries(classes.map((c) => [c, 0])),
        snoreBandSec: emptyBands(),
        spec: meter ? new Float64Array(meter.bands) : null,
        specN: 0,
      };
      open.set(t, a);
    }
    return a;
  }

  function emit(a) {
    open.delete(a.t);
    const record = {
      sessionId,
      t: a.t,
      floorDb: round1(a.floorDb),
      leqDb: a.blocks ? round1(10 * Math.log10(a.energy / a.blocks)) : null,
      l10Db: a.blocks ? round1(a.hist.quantile(90)) : null,
      maxDb: round1(a.maxDb),
      coveredSec: round1(a.blocks * blockSec),
      windows: a.windows,
      windowsClassified: a.windowsClassified,
      windowsUnknown: a.windowsUnknown,
      windowsSkipped: a.windowsSkipped,
      secondsByClass: a.secondsByClass,
      eventsByClass: a.eventsByClass,
      snoreBandSec: a.snoreBandSec,
    };
    if (a.specN) record.spectrum = encodeSpectrum(a.spec.map((x) => x / a.specN), land);
    a.hist.clear();
    spareHists.push(a.hist);
    if (a.blocks > 0 || a.windows > 0) onMinute(record);
  }

  return {
    pushBlock({ at, dbfs, floorDb, pcm }) {
      const a = acc(at - 1); // a block stamped at its end belongs to the minute it ends in
      if (meter && pcm && tick++ % land.everyBlocks === 0) {
        const db = meter.push(pcm);
        for (let i = 0; i < db.length; i++) a.spec[i] += db[i];
        a.specN++;
      }
      a.blocks++;
      a.energy += 10 ** (dbfs / 10);
      if (dbfs > a.maxDb) a.maxDb = dbfs;
      a.hist.add(dbfs);
      a.floorDb = floorDb;
    },
    pushWindow({ at, classified, unknown, skipped, activeCls, snrDb }) {
      const a = acc(at);
      a.windows++;
      if (classified) a.windowsClassified++;
      if (classified && unknown) a.windowsUnknown++;
      if (skipped) a.windowsSkipped++;
      if (activeCls) {
        a.secondsByClass[activeCls] = (a.secondsByClass[activeCls] || 0) + hopSec;
        if (activeCls === "snore") a.snoreBandSec[bandOf(snrDb, edges)] += hopSec;
      }
    },
    pushEventOpen(cls, at) {
      const a = acc(at);
      a.eventsByClass[cls] = (a.eventsByClass[cls] || 0) + 1;
    },
    /** Emit every minute that ends at or before t, oldest first. */
    closeUpTo(t) {
      const done = [...open.values()].filter((a) => a.t + MINUTE <= t).sort((x, y) => x.t - y.t);
      done.forEach(emit);
    },
    flush() {
      [...open.values()].sort((x, y) => x.t - y.t).forEach(emit);
    },
  };
}
