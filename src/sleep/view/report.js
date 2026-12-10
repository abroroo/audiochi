/**
 * Night report model (07 "Night report", 08 "Night report contents"): the state (empty,
 * short, partial, multi-session), header, summary tiles with our own metric names, and the
 * data-quality box with every coverage gap and its cause. Numbers are rounded for display only.
 */
import { GAP_CAUSES } from "./copy";
import { DASH, fmtClock, fmtDuration, fmtNight, fmtNum, fmtPct } from "./format";

const QUALITY = { good: "Good", fair: "Fair", poor: "Poor" };

/** @returns {{ state: string, empty: boolean, short: boolean, partial: boolean,
 *   multiSession: boolean }} */
export function reportFlags(night, config) {
  const s = night.summary;
  const short = !!s.short;
  const empty = s.eventCount === 0;
  const partial = s.coveragePct !== null && s.coveragePct < config.report.lowCoveragePct;
  const multiSession = night.sessions.length > 1;
  const state = short ? "short" : empty ? "empty" : partial ? "partial" : "ready";
  return { state, empty, short, partial, multiSession };
}

/** Summary tiles: value plus unit; nulls show as a dash. */
export function tiles(s) {
  return [
    { key: "snore", label: "Snoring", value: fmtNum(s.snoreMinutesPerHour, 1), unit: "min/h" },
    { key: "loud", label: "Loud snoring", value: fmtPct(s.loudSnorePct), unit: "of snoring" },
    { key: "episodes", label: "Snore episodes", value: String(s.snoreEpisodes), unit: "" },
    { key: "coughs", label: "Coughs", value: String(s.coughCount), unit: "" },
    { key: "talk", label: "Talking", value: fmtNum(s.talkMinutes, 1), unit: "min" },
    {
      key: "coverage",
      label: "Listened",
      value: fmtPct(s.coveragePct),
      unit: fmtDuration(s.coveredMinutes * 60000),
    },
  ];
}

/** "Listened 5 h 10 m of 7 h 30 m" */
const listened = (s) =>
  `Listened ${fmtDuration(s.coveredMinutes * 60000)} of ${fmtDuration(s.wallMinutes * 60000)}`;

/** Gaps under a minute are counted in one line instead of listed one by one. */
const LIST_MIN_MS = 60000;

/** "14 short gaps (under a minute each), 38 s in all", or null. */
function shortGapsText(gaps) {
  if (!gaps.length) return null;
  const sec = Math.round(gaps.reduce((t, g) => t + g.end - g.start, 0) / 1000);
  const n = gaps.length;
  return `${n} short gap${n === 1 ? "" : "s"} (under a minute each), ${sec} s in all`;
}

/** The data-quality box (always visible). */
export function qualityBox(night) {
  const s = night.summary;
  const tz = night.span.tz;
  const killed = night.sessions.filter((x) => x.endReason === "killed");
  const listed = night.gaps.filter((g) => g.end - g.start >= LIST_MIN_MS);
  return {
    level: s.quality,
    levelText: QUALITY[s.quality] || s.quality,
    rows: [
      {
        label: "Listened",
        value: `${fmtDuration(s.coveredMinutes * 60000)} of ${fmtDuration(s.wallMinutes * 60000)}`,
      },
      { label: "Coverage", value: fmtPct(s.coveragePct) },
      {
        label: "Noise floor",
        value: s.noiseFloorDb === null ? DASH : `${fmtNum(s.noiseFloorDb, 0)} dBFS (relative)`,
      },
      { label: "Unclear sounds", value: fmtPct(s.unknownPct) },
      {
        label: "Confirmed as you",
        value: s.confirmedPct === null ? "no labels yet" : fmtPct(s.confirmedPct),
      },
      { label: "Detection version", value: night.sessions[0].configVersion || DASH },
    ],
    shortGaps: shortGapsText(night.gaps.filter((g) => g.end - g.start < LIST_MIN_MS)),
    gaps: listed.map((g) => ({
      key: `${g.start}`,
      time: `${fmtClock(g.start, tz)}–${fmtClock(g.end, tz)}`,
      duration: fmtDuration(g.end - g.start),
      cause: g.causes.map((c) => GAP_CAUSES[c] || c).join(", ") || GAP_CAUSES.unknown,
    })),
    notes: killed.map((x) => `Recording stopped unexpectedly at ${fmtClock(x.end, tz)}.`),
  };
}

/**
 * @param {any} night result of engine.reports.night()
 * @param {{ config: any }} opts
 */
export function reportView(night, { config }) {
  const s = night.summary;
  const tz = night.span.tz;
  const flags = reportFlags(night, config);
  return {
    ...flags,
    nightOf: night.nightOf,
    title: `Night of ${fmtNight(night.nightOf)}`,
    range: `${fmtClock(night.span.start, tz)} – ${fmtClock(night.span.end, tz)}`,
    duration: fmtDuration(night.span.end - night.span.start),
    sessionsNote: flags.multiSession ? `${night.sessions.length} recordings this night` : null,
    text: night.text,
    emptyText: flags.empty && !flags.short ? "Quiet night: no sounds above the noise floor." : null,
    shortText: flags.short ? "Too short to summarise." : null,
    partialNote: flags.partial && !flags.short ? listened(s) : null,
    tiles: tiles(s),
    quality: qualityBox(night),
  };
}
