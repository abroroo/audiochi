/**
 * Snore episodes, fed live. Snore onsets (breath-level onsets heard while a snore event is
 * active, see onsets.js) open an episode once episodes.minEvents of them fall within
 * episodes.windowSec. The episode is regular when the median inter-onset interval is between
 * periodMinSec and periodMaxSec: breathing-rate spacing is the best single filter against fans
 * and one-off noises. It closes after closeAfterSec without snoring.
 */

/** @typedef {{ start: number, end: number, events: number, onsets: number, regular: boolean,
 *   medianPeriodSec: number, loudSec: number }} Episode */

const LOUD = new Set(["loud", "veryLoud"]);

function median(values) {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * @param {any} config
 */
export function createEpisodes(config) {
  const { minEvents, windowSec, periodMinSec, periodMaxSec, closeAfterSec } = config.episodes;
  const windowMs = windowSec * 1000;
  let recent = []; // candidate onsets before an episode opens: { t, ev }
  let cur = null; // { start, end, events: Set, onsetTimes: number[], loudSec }

  function snapshot() {
    const intervals = [];
    for (let i = 1; i < cur.onsetTimes.length; i++) {
      const d = (cur.onsetTimes[i] - cur.onsetTimes[i - 1]) / 1000;
      if (d <= windowSec) intervals.push(d); // pauses between snore runs are not periods
    }
    const p = median(intervals);
    return {
      start: cur.start,
      end: cur.end,
      events: cur.events.size,
      onsets: cur.onsetTimes.length,
      regular: p >= periodMinSec && p <= periodMaxSec,
      medianPeriodSec: Number.isNaN(p) ? 0 : p,
      loudSec: cur.loudSec,
    };
  }

  return {
    /**
     * Onsets heard during snore event `ev` (an id or any key).
     * @returns {boolean} true when this opened an episode
     */
    addOnsets(times, ev) {
      for (const t of times) {
        if (cur) {
          cur.onsetTimes.push(t);
          cur.events.add(ev);
          cur.end = Math.max(cur.end, t);
          continue;
        }
        recent.push({ t, ev });
        recent = recent.filter((r) => t - r.t <= windowMs);
        if (recent.length >= minEvents) {
          cur = {
            start: recent[0].t,
            end: t,
            events: new Set(recent.map((r) => r.ev)),
            onsetTimes: recent.map((r) => r.t),
            loudSec: 0,
          };
          recent = [];
          return true;
        }
      }
      return false;
    },
    /** Snoring is still audible at t (an active snore window). */
    touch(t) {
      if (cur) cur.end = Math.max(cur.end, t);
    },
    /**
     * A snore event closed.
     * @returns {boolean} whether it belongs to the open episode
     */
    endEvent(event, ev) {
      if (!cur || event.end < cur.start) return false;
      cur.events.add(ev);
      cur.end = Math.max(cur.end, event.end);
      if (LOUD.has(event.band)) cur.loudSec += (event.end - event.start) / 1000;
      return true;
    },
    /** @returns {Episode|null} the episode, when this closed it */
    tick(now) {
      if (recent.length && now - recent[recent.length - 1].t > windowMs) recent = [];
      if (!cur || now - cur.end <= closeAfterSec * 1000) return null;
      const e = snapshot();
      cur = null;
      return e;
    },
    flush() {
      if (!cur) return null;
      const e = snapshot();
      cur = null;
      return e;
    },
    current: () => (cur ? snapshot() : null),
  };
}
