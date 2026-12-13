/**
 * The morning summary at the top of the night report (07 "Morning summary", D50): how long
 * the person snored in all, the longest stretch, the loudest moment (each with a clip to play
 * when one was kept), when snoring started, coughs and talking. Plain facts, exact times.
 */
import { loudestOf } from "../analytics/stretches";
import { BAND_LABELS } from "./classes";
import { fmtClock, fmtSpan } from "./format";

const stretchText = (n) => `${n} stretch${n === 1 ? "" : "es"}`;
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** The loudest event among `events` that kept a clip, else null. */
function clipIn(events, clipIds) {
  return loudestOf(events.filter((e) => e.clipId && clipIds.has(e.clipId)))?.clipId ?? null;
}

/**
 * @param {any} night engine.reports.night() (summary, span, stretches, events, clips)
 * @returns {null | { snored: boolean, big: string, label: string, sub: string|null,
 *   rows: { key: string, label: string, value: string, detail: string|null,
 *   clipId: string|null }[], note: string|null }} null for a night too short to summarise
 */
export function morningView(night) {
  const s = night.summary;
  if (!s || s.short) return null;
  const tz = night.span.tz;
  const stretches = night.stretches || [];
  const clipIds = new Set(night.clips.map((c) => c.id));
  const rows = [];
  const snored = stretches.length > 0;
  if (snored) {
    const longest = stretches.reduce((a, b) => (b.ms > a.ms ? b : a));
    rows.push({
      key: "longest",
      label: "Longest stretch",
      value: `${fmtClock(longest.start, tz)}–${fmtClock(longest.end, tz)}`,
      detail: fmtSpan(longest.ms),
      clipId: clipIn(longest.events, clipIds),
    });
    // the loudest snore; one with a kept clip in the same loudness band is just as loud and
    // can be played, so it wins
    const all = stretches.flatMap((x) => x.events);
    const top = loudestOf(all);
    const heard = loudestOf(all.filter((e) => e.clipId && clipIds.has(e.clipId)));
    const loud = heard && heard.band === top.band ? heard : top;
    const loudClip = loud.clipId && clipIds.has(loud.clipId) ? loud.clipId : null;
    const what = BAND_LABELS[loud.band] ? `${cap(BAND_LABELS[loud.band])} snore` : "Snore";
    rows.push({
      key: "loudest",
      label: "Loudest moment",
      value: fmtClock(loud.start, tz),
      detail: loudClip ? what : `${what} · no clip kept`,
      clipId: loudClip,
    });
    rows.push({
      key: "first",
      label: "Snoring started",
      value: fmtClock(stretches[0].start, tz),
      detail: null,
      clipId: null,
    });
  }
  rows.push({
    key: "coughs",
    label: "Coughs",
    value: String(s.coughCount ?? 0),
    detail: null,
    clipId: null,
  });
  if ((s.talkMinutes ?? 0) > 0) {
    rows.push({
      key: "talk",
      label: "Talking",
      value: fmtSpan(s.talkMinutes * 60000),
      detail: null,
      clipId: null,
    });
  }
  const pct =
    s.coveredMinutes > 0 ? Math.round((s.snoreMinutes * 100) / s.coveredMinutes) : null;
  return {
    snored,
    big: snored ? fmtSpan(s.snoreMinutes * 60000) : "No snoring",
    label: snored ? "snoring" : "logged this night",
    sub: snored
      ? `in ${stretchText(stretches.length)}` +
        (pct !== null ? ` · ${pct} % of the time listened` : "")
      : null,
    rows,
    note: snored
      ? "A stretch runs from its first snore to its last, the breaths in between included."
      : null,
  };
}
