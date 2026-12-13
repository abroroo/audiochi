/**
 * "Your week, wrapped" (07 "Wrapped", D36): total snoring, quietest and loudest nights, the
 * trend, the weekly champion, the top clip and a persona of the week, from the nights of the
 * last 7 days (3 or more). Slides without data are left out.
 */
import { snoreScore } from "../analytics/whoSnored";
import { fmtDuration, fmtNight, fmtNum } from "./format";
import { persona } from "./persona";
import { loudestFields } from "./wrapped";
import { whoFields } from "./whoSnored";
import { loudestSnore, slide } from "./wrappedParts";
import { shiftNight } from "./records";

export const WEEK_MIN_NIGHTS = 3;

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const dm = (nightOf) => {
  const [, m, d] = nightOf.split("-").map(Number);
  return { d, m: MONTHS[m - 1] };
};
/** "3–10 Dec" or "28 Nov – 4 Dec" */
export function weekRange(from, to) {
  const a = dm(from);
  const b = dm(to);
  return a.m === b.m ? `${a.d}–${b.d} ${b.m}` : `${a.d} ${a.m} – ${b.d} ${b.m}`;
}

/**
 * Nights of the 7 days ending at `endNightOf` (inclusive), newest first.
 * @param {{ nightOf: string }[]} recent engine.reports.recent()
 */
export function weekNights(recent, endNightOf) {
  const from = shiftNight(endNightOf, -6);
  return recent.filter((n) => n.nightOf >= from && n.nightOf <= endNightOf);
}

/** The week's end night when the last 7 days hold enough nights for a week story, or null. */
export function weekWrappedEnd(recent, endNightOf) {
  const end = recent.reduce((a, n) => (n.nightOf > a ? n.nightOf : a), endNightOf);
  return weekNights(recent, end).length >= WEEK_MIN_NIGHTS ? end : null;
}

const valueOf = (n) => (n.summary.short ? null : n.summary.snoreMinutesPerHour);
const avg = (xs) => xs.reduce((t, x) => t + x, 0) / xs.length;

/** "Getting quieter" / "Getting louder" / "Holding steady" from the two halves of the week. */
export function weekTrend(values) {
  if (values.length < 3) return null;
  const half = Math.floor(values.length / 2);
  const a = avg(values.slice(0, half));
  const b = avg(values.slice(values.length - half));
  if (a === 0 && b === 0) return { big: "Holding steady", line: "Quiet all week" };
  const change = a === 0 ? 1 : (b - a) / a;
  if (Math.abs(change) < 0.15) return { big: "Holding steady", line: "Much the same all week" };
  const pct = `${Math.min(999, Math.round(Math.abs(change) * 100))} %`;
  return change < 0
    ? { big: "Getting quieter", line: `${pct} less snoring later in the week` }
    : { big: "Getting louder", line: `${pct} more snoring later in the week` };
}

/**
 * @param {{ nights: any[] }} input engine.reports.night() for each night of the last 7 days
 * @returns {null | { kind: "week", title: string, slides: any[], share: any }}
 */
export function weekWrapped({ nights }) {
  if (nights.length < WEEK_MIN_NIGHTS) return null;
  const all = [...nights].sort((a, b) => (a.nightOf < b.nightOf ? -1 : 1));
  const first = all[0].nightOf;
  const last = all.at(-1).nightOf;
  const tz = all.at(-1).span.tz;
  const range = weekRange(first, last);
  const slides = [];
  const add = (fields) => slides.push(slide(slides.length, fields));
  const covered = all.reduce((t, n) => t + (n.summary.coveredMinutes || 0), 0);
  add({
    id: "intro",
    eyebrow: "Your week, wrapped",
    big: range,
    lines: [`${all.length} nights`, `${fmtDuration(covered * 60000)} of listening`],
  });
  const snoreMin = all.reduce((t, n) => t + (n.summary.snoreMinutes || 0), 0);
  const songs = Math.round(snoreMin / 3.5);
  add({
    id: "total",
    eyebrow: "This week you snored for",
    big: String(Math.round(snoreMin)),
    unit: "minutes",
    lines: songs >= 1 ? [`About ${songs} song${songs === 1 ? "" : "s"}' worth`] : [],
  });
  const rated = all.filter((n) => valueOf(n) !== null);
  if (rated.length >= 2) {
    const best = rated.reduce((a, b) => (valueOf(b) < valueOf(a) ? b : a));
    const worst = rated.reduce((a, b) => (valueOf(b) > valueOf(a) ? b : a));
    add({
      id: "best",
      eyebrow: "Your quietest night",
      big: fmtNight(best.nightOf),
      unit: `${fmtNum(valueOf(best), 1)} min/h`,
      lines: [`Loudest: ${fmtNight(worst.nightOf)} · ${fmtNum(valueOf(worst), 1)} min/h`],
    });
  }
  const trend = weekTrend(rated.map(valueOf));
  if (trend) add({ id: "trend", eyebrow: "The trend", big: trend.big, lines: [trend.line] });
  const merged = {
    events: all.flatMap((n) => n.events),
    clips: all.flatMap((n) => n.clips),
    labels: all.flatMap((n) => n.labels),
  };
  const score = snoreScore(merged.labels);
  const champ = whoFields(score.me, score.people, all.at(-1).people, "This week's champion");
  if (merged.events.some((e) => e.cls === "snore")) add(champ);
  const top = loudestSnore(merged);
  if (top?.clip) add({ ...loudestFields(top, tz, "Top clip of the week"), id: "top" });
  const p = persona({ events: merged.events, episodes: all.flatMap((n) => n.episodes || []), tz });
  add({ id: "persona", eyebrow: "Persona of the week", big: p.name, lines: [p.line] });
  add({
    id: "outro",
    eyebrow: range,
    big: rated.length ? fmtNum(avg(rated.map(valueOf)), 1) : "—",
    unit: "min/h on average",
    lines: [score.me + score.others ? champ.big : null, p.name].filter(Boolean),
  });
  return {
    kind: "week",
    title: `Week of ${range}, wrapped`,
    slides,
    share: {
      title: "My week, wrapped",
      text: `My week, wrapped: ${range}, ${p.name}.`,
      fileBase: `week-wrapped-${last}`,
    },
  };
}
