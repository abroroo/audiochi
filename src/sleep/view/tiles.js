/**
 * Night report summary tiles (07 "Summary tiles", 08 "Night report contents"): the night's
 * value with its unit, and "usual" (the median of the 7 nights before) for context.
 */
import { fmtDuration, fmtNum, fmtPct, fmtSpan } from "./format";

const span = (min) => fmtSpan(min * 60000);

/** A median count: whole when it is whole (2), else one decimal (2.5). */
const count = (x) => fmtNum(x, Number.isInteger(x) ? 0 : 1);

/** "usual 3.4" from the 7 nights before (08), or null without enough of them. */
const usualOf = (usual, field, fmt) =>
  usual && Number.isFinite(usual[field]) ? `usual ${fmt(usual[field])}` : null;

/**
 * Summary tiles: value plus unit, and the usual value when the report has one; nulls show
 * as a dash.
 * @param {any} s NightSummary
 * @param {any} [usual] reports.night().usual: medians of the 7 nights before
 */
export function tiles(s, usual = null) {
  const u = (field, fmt) => usualOf(usual, field, fmt);
  return [
    {
      key: "snoreTime",
      label: "Snoring",
      value: span(s.snoreMinutes),
      unit: "",
      usual: u("snoreMinutes", span),
    },
    {
      key: "snore",
      label: "Snoring rate",
      value: fmtNum(s.snoreMinutesPerHour, 1),
      unit: "min/h",
      usual: u("snoreMinutesPerHour", (x) => fmtNum(x, 1)),
    },
    {
      key: "loud",
      label: "Loud snoring",
      value: fmtPct(s.loudSnorePct),
      unit: "of snoring",
      usual: u("loudSnorePct", fmtPct),
    },
    {
      key: "coughs",
      label: "Coughs",
      value: String(s.coughCount),
      unit: "",
      usual: u("coughCount", count),
    },
    {
      key: "talk",
      label: "Talking",
      value: span(s.talkMinutes),
      unit: "",
      usual: u("talkMinutes", span),
    },
    {
      key: "coverage",
      label: "Listened",
      value: fmtPct(s.coveragePct),
      unit: fmtDuration(s.coveredMinutes * 60000),
    },
  ];
}
