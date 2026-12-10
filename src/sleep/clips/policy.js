/**
 * Which clips to keep (05, "Clips"): per-class quotas, a nightly cap, review slots reserved for
 * low-confidence or mostly-unknown events (the most useful ones to label), and replacement of
 * the worst kept clip by a better one. Decided before any bytes are written; pure.
 */

/** @typedef {{ clipId: string, eventId: string, cls: string, score: number,
 *   slot: "class"|"review" }} Kept */
/** @typedef {{ keep: false, reason: string } | { keep: true, entry: Kept,
 *   replaces: Kept|null }} Decision */

/**
 * @param {any} config
 * @param {{ keepTalk?: boolean }} [opts] the user setting; defaults to clips.keepTalk
 */
export function createClipPolicy(config, { keepTalk = config.clips.keepTalk } = {}) {
  const c = config.clips;
  const reviewCap = Math.min(c.reviewSlots, c.maxPerNight);
  const classCap = c.maxPerNight - reviewCap;
  /** @type {Map<string, Kept>} */
  const kept = new Map();
  const episodesSeen = new Set();

  const quota = (cls) => c.quota[cls] ?? 0;
  const isReview = (e) => e.meanP < c.reviewMaxP || e.unknownShare >= c.reviewMinUnknown;
  const pool = (pred) => [...kept.values()].filter(pred);
  const worst = (list) => list.reduce((w, k) => (!w || k.score < w.score ? k : w), null);

  function score(e) {
    let s = e.meanP * (1 + e.peakSnrDb / 30);
    if (e.episodeId && !episodesSeen.has(e.episodeId)) s += c.episodeBonus;
    return s;
  }

  function take(e, clipId, slot, s, replaces) {
    const entry = { clipId, eventId: e.id, cls: e.cls, score: s, slot };
    if (replaces) kept.delete(replaces.clipId);
    kept.set(clipId, entry);
    return { keep: true, entry, replaces };
  }

  function tryReview(e, clipId) {
    if (!reviewCap || !isReview(e)) return null;
    const s = 1 - e.meanP + e.unknownShare;
    const list = pool((k) => k.slot === "review");
    if (list.length < reviewCap) return take(e, clipId, "review", s, null);
    const w = worst(list);
    return s > w.score ? take(e, clipId, "review", s, w) : null;
  }

  function tryClass(e, clipId, s) {
    const all = pool((k) => k.slot === "class");
    const mine = all.filter((k) => k.cls === e.cls);
    if (mine.length < quota(e.cls) && all.length < classCap)
      return take(e, clipId, "class", s, null);
    const w = worst(mine.length >= quota(e.cls) ? mine : all);
    if (w && s > w.score) return take(e, clipId, "class", s, w);
    return { keep: false, reason: mine.length >= quota(e.cls) ? "quotaFull" : "nightCap" };
  }

  return {
    /**
     * Decide for a closed event and reserve the slot at once (writes are async).
     * @param {{ id: string, cls: string, meanP: number, peakSnrDb: number,
     *   unknownShare: number, episodeId: string|null }} e
     * @param {string} clipId id the clip will get if kept
     * @returns {Decision}
     */
    decide(e, clipId) {
      const s = score(e);
      if (e.episodeId) episodesSeen.add(e.episodeId);
      if (e.cls === "talk" && !keepTalk) return { keep: false, reason: "talkOff" };
      const review = tryReview(e, clipId);
      if (review) return review;
      if (quota(e.cls) <= 0) return { keep: false, reason: "quota" };
      return tryClass(e, clipId, s);
    },
    /** Give back a reservation whose write failed (and restore what it replaced). */
    undo(decision) {
      if (!decision.keep) return;
      kept.delete(decision.entry.clipId);
      if (decision.replaces) kept.set(decision.replaces.clipId, decision.replaces);
    },
    /** Restore kept clips after a relaunch (ClipRecords carry cls, score and slot). */
    seed(records) {
      for (const r of records) {
        kept.set(r.id, {
          clipId: r.id,
          eventId: r.eventId,
          cls: r.cls,
          score: r.score,
          slot: r.slot,
        });
      }
    },
    kept: () => [...kept.values()],
  };
}
