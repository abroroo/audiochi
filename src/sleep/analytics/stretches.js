/**
 * Snoring stretches (08 "Snoring time", D50): a person snores breath by breath, so the engine
 * logs many short snore events with quiet in between. An episode (detect/episodes.js) already
 * groups the breaths of one run; a stretch is that run as the person lived it, from its first
 * snore to its last, short pauses included. "Snoring time" is the sum of the stretches, not the
 * seconds of sound, so ten minutes of snoring reads as ten minutes.
 */

const BAND_RANK = { quiet: 0, light: 1, loud: 2, veryLoud: 3 };

/** Higher is louder: the band first, then the peak SNR within it. */
export const loudnessOf = (e) =>
  (BAND_RANK[e.band] ?? 0) * 1000 + (Number.isFinite(e.peakSnrDb) ? e.peakSnrDb : 0);

/** The loudest of some events (the earliest one on a tie), or null. */
export function loudestOf(events) {
  let best = null;
  for (const e of events) if (!best || loudnessOf(e) > loudnessOf(best)) best = e;
  return best;
}

/**
 * @typedef {{ id: string, start: number, end: number, ms: number, events: any[] }} Stretch
 *   events: the counted snore events inside it, by start time
 */

/**
 * @param {any[]} snore counted snore events (nightSummary.countedSnore)
 * @param {any[]} episodes the night's episode records
 * @returns {Stretch[]} by start time, never overlapping
 */
export function snoreStretches(snore, episodes) {
  const epOf = new Map(episodes.map((ep) => [ep.id, ep]));
  const groups = new Map();
  for (const e of snore) {
    // an event outside any episode (snoreRequiresEpisode off) is a stretch of its own
    const key = e.episodeId && epOf.has(e.episodeId) ? e.episodeId : `event:${e.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  }
  const spans = [];
  for (const [key, evs] of groups) {
    const ep = epOf.get(key);
    let start = Math.min(...evs.map((e) => e.start));
    let end = Math.max(...evs.map((e) => e.end));
    if (ep && Number.isFinite(ep.start)) start = Math.min(start, ep.start);
    if (ep && Number.isFinite(ep.end)) end = Math.max(end, ep.end);
    spans.push({ id: key, start, end: Math.max(start, end), events: evs });
  }
  spans.sort((a, b) => a.start - b.start);
  // two sessions or a reopened episode can overlap: count shared time once
  const out = [];
  for (const s of spans) {
    const last = out[out.length - 1];
    if (last && s.start <= last.end) {
      last.end = Math.max(last.end, s.end);
      last.events = last.events.concat(s.events);
    } else out.push({ ...s });
  }
  for (const s of out) {
    s.ms = s.end - s.start;
    s.events.sort((a, b) => a.start - b.start);
  }
  return out;
}

/** @param {Stretch[]} stretches @returns {number} total ms */
export const stretchMs = (stretches) => stretches.reduce((t, s) => t + s.ms, 0);

/** @param {Stretch[]} stretches @returns {Stretch|null} the longest (the earliest on a tie) */
export function longestStretch(stretches) {
  let best = null;
  for (const s of stretches) if (!best || s.ms > best.ms) best = s;
  return best;
}
