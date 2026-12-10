/**
 * Builds events from the per-window winner. Opens on activation with the onset at the window
 * start; extends while the class stays active; closes after events.<class>.mergeGapSec without
 * it (end = last active window end), drops events shorter than minSec, and splits events longer
 * than events.maxSec so no record spans hours. Events of one class never overlap.
 */
import { bandOf } from "./bands";

/** @typedef {{ start: number, end: number, cls: string|null, p: number, snrDb: number,
 *   dbfs: number, unknown: boolean }} WindowIn   times in ms */
/** @typedef {{ start: number, end: number, cls: string, peakP: number, meanP: number,
 *   peakSnrDb: number, peakDbfs: number, band: string, unknownShare: number,
 *   windows: number }} BuiltEvent */

const NOTHING = Object.freeze({ opened: null, closed: Object.freeze([]) });

/**
 * @param {any} config
 * @returns {{ push(w: WindowIn): { opened: BuiltEvent|null, closed: BuiltEvent[] },
 *   flush(at?: number): BuiltEvent[], current(): BuiltEvent|null,
 *   stats(): { dropped: number, splits: number } }}
 */
export function createEventBuilder(config) {
  const maxMs = config.events.maxSec * 1000;
  const edges = config.events.bandsSnrDb;
  const lastEnd = {}; // per class: end of the last closed event (no overlap within a class)
  let cur = null;
  let dropped = 0;
  let splits = 0;

  function open(w, start) {
    cur = {
      cls: w.cls,
      start,
      lastActiveEnd: w.end,
      sumP: 0,
      peakP: 0,
      n: 0,
      unknownN: 0,
      peakSnrDb: -Infinity,
      peakDbfs: -Infinity,
    };
    absorb(w);
    return snapshot(cur.lastActiveEnd);
  }

  function absorb(w) {
    cur.lastActiveEnd = Math.max(cur.lastActiveEnd, w.end);
    cur.sumP += w.p;
    cur.peakP = Math.max(cur.peakP, w.p);
    cur.n++;
    if (w.unknown) cur.unknownN++;
    if (w.snrDb > cur.peakSnrDb) cur.peakSnrDb = w.snrDb;
    if (w.dbfs > cur.peakDbfs) cur.peakDbfs = w.dbfs;
  }

  function snapshot(end) {
    return {
      start: cur.start,
      end,
      cls: cur.cls,
      peakP: cur.peakP,
      meanP: cur.sumP / cur.n,
      peakSnrDb: cur.peakSnrDb,
      peakDbfs: cur.peakDbfs,
      band: bandOf(cur.peakSnrDb, edges),
      unknownShare: cur.unknownN / cur.n,
      windows: cur.n,
    };
  }

  /** Close the open event at `end` (capped to its last active end). */
  function close(end = cur.lastActiveEnd) {
    const e = snapshot(Math.min(end, cur.lastActiveEnd));
    lastEnd[e.cls] = e.end;
    cur = null;
    if (e.end - e.start < config.events[e.cls].minSec * 1000) {
      dropped++;
      return null;
    }
    return e;
  }

  function push(w) {
    const closed = [];
    let opened = null;
    if (cur && w.cls !== cur.cls) {
      const gapMs = config.events[cur.cls].mergeGapSec * 1000;
      if (w.cls !== null || w.end - cur.lastActiveEnd > gapMs) {
        const e = close();
        if (e) closed.push(e);
      }
    }
    if (w.cls !== null) {
      if (!cur) {
        opened = open(w, Math.max(w.start, lastEnd[w.cls] ?? -Infinity));
      } else if (w.cls === cur.cls) {
        absorb(w);
        if (cur.lastActiveEnd - cur.start >= maxMs) {
          const splitAt = cur.start + maxMs;
          const carry = { ...w, start: splitAt };
          const e = close(splitAt);
          if (e) closed.push(e);
          splits++;
          if (w.end > splitAt) opened = open(carry, splitAt);
        }
      }
    }
    return opened || closed.length ? { opened, closed } : NOTHING;
  }

  return {
    push,
    /** Close any open event (pause, gap, stop). `at` caps the end (last good frame). */
    flush(at = Infinity) {
      if (!cur) return [];
      const e = close(at);
      return e ? [e] : [];
    },
    current: () => (cur ? snapshot(cur.lastActiveEnd) : null),
    stats: () => ({ dropped, splits }),
  };
}
