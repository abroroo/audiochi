/**
 * Recent nights on the home screen (07 "Home": last night card, link to nights): one line per
 * night with its date, length, coverage and snoring, newest first.
 */
import { fmtDuration, fmtNight, fmtPct, fmtSpan } from "./format";

/** @param {any[]} recent engine.reports.recent() */
export function nightCards(recent) {
  return recent.map((n) => {
    const s = n.summary || {};
    return {
      nightOf: n.nightOf,
      href: `/sleep/night?id=${n.nightOf}`,
      date: fmtNight(n.nightOf),
      length: fmtDuration(n.end - n.start),
      coverage: fmtPct(s.coveragePct),
      snore: s.short
        ? "too short"
        : s.snoreMinutes > 0
          ? `${fmtSpan(s.snoreMinutes * 60000)} snoring`
          : "no snoring",
      quality: s.quality || null,
      text: s.short
        ? "Too short to summarise."
        : `${s.snoreStretches ?? 0} snoring stretches · ${s.coughCount ?? 0} coughs`,
    };
  });
}
