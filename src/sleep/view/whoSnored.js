/**
 * "Who snored" block on the report and the weekly scoreboard on home (07 "Who snored", D31):
 * friendly counts from the person's labels, never a verdict about anyone's health.
 */
import { snoreScore, whoSnored } from "../analytics/whoSnored";
import { fmtNum } from "./format";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const mins = (m) => (m > 0 ? `${fmtNum(m, m < 10 ? 1 : 0)} min` : "");

function leadOf(me, partner) {
  if (me + partner === 0) return null;
  if (me === partner) return "Dead heat so far";
  return partner > me ? "Mostly your partner, so far" : "Mostly you, so far";
}

function hintOf(s, empty) {
  if (empty) {
    return `${plural(s.total, "snore")} tonight. Label a few clips Me or Partner to find out who.`;
  }
  if (s.unsure.count > 0) return "Label more snore clips to sharpen this.";
  return "Every snore labelled. Nice detective work.";
}

/**
 * @param {{ events: any[], labels: any[] }} night engine.reports.night()
 * @returns {null | { empty: boolean, parts: { key: string, label: string, count: number,
 *   minutes: string }[], line: string, lead: string|null, hint: string|null }}
 *   null when the night has no snores at all
 */
export function whoView(night) {
  const s = whoSnored(night);
  if (s.total === 0) return null;
  const parts = [
    { key: "me", label: "You", count: s.me.count, minutes: mins(s.me.minutes) },
    { key: "partner", label: "Partner", count: s.partner.count, minutes: mins(s.partner.minutes) },
    {
      key: "unsure",
      label: "not sure yet",
      count: s.unsure.count,
      minutes: mins(s.unsure.minutes),
    },
  ];
  const empty = s.me.count + s.partner.count === 0;
  return {
    empty,
    parts,
    line: `You ${s.me.count} · Partner ${s.partner.count} · ${s.unsure.count} not sure yet`,
    lead: leadOf(s.me.count, s.partner.count),
    hint: hintOf(s, empty),
  };
}

/**
 * @param {{ cls: string, verdict: string }[]} labels snore labels of the last nights
 * @returns {null | { text: string, quip: string }} null when there are no Me/Partner labels
 */
export function scoreboardView(labels) {
  const { me, partner } = snoreScore(labels);
  if (me + partner === 0) return null;
  const quip = partner > me ? "Partner leads" : me > partner ? "You lead" : "Dead heat";
  return { text: `This week: You ${me} · Partner ${partner}`, quip };
}
