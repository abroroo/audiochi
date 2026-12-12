/**
 * "Your night, wrapped" (07 "Wrapped", D36): the story's slides from one night's records and
 * recent history. A slide whose data is missing is left out; the intro and outro always stay.
 * Talk is never a clip slide (D33).
 */
import { whoSnored } from "../analytics/whoSnored";
import { BAND_LABELS } from "./classes";
import { fmtClock, fmtDuration, fmtNight, fmtNum } from "./format";
import { clockAmPm } from "./shareCard";
import { persona } from "./persona";
import { landscapeGrid } from "./landscape";
import {
  busiestHour,
  CLIP_MAX_SEC,
  clipRef,
  compareUsual,
  hourRange,
  HOLD_SEC,
  loudestSnore,
  quietStretch,
  slide,
} from "./wrappedParts";

const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** The loudest-moment slide fields (shared with the week). */
export function loudestFields(e, tz, eyebrow) {
  const clip = e.clip ? clipRef(e) : null;
  const band = BAND_LABELS[e.band];
  return {
    id: "loudest",
    eyebrow,
    big: clockAmPm(e.start, tz),
    lines: [band ? `${cap(band)} snore` : "Snore", clip ? "Sound on" : "No clip kept for this one"],
    clip,
    holdSec: clip ? Math.min(CLIP_MAX_SEC, clip.durationSec) + 1 : HOLD_SEC,
  };
}

/** Who-snored slide fields from Me / Partner counts. */
export function whoFields(me, partner, eyebrow = "Who snored?") {
  if (me + partner === 0) {
    return {
      id: "who",
      eyebrow,
      big: "Case open",
      lines: ["Label a few clips Me or Partner", "and the verdict shows up here."],
    };
  }
  const score = partner >= me ? `${partner}–${me}` : `${me}–${partner}`;
  const big = partner > me ? "Partner wins" : me > partner ? "You win" : "It's a tie";
  return { id: "who", eyebrow, big, unit: score, lines: ["From the clips you labelled"] };
}

/**
 * @param {{ night: any, history?: any[] }} input night = engine.reports.night(),
 *   history = engine.reports.recent() (other nights, for "your usual")
 * @returns {{ kind: "night", title: string, slides: any[], share: any }}
 */
export function nightWrapped({ night, history = [] }) {
  const s = night.summary;
  const tz = night.span.tz;
  const date = fmtNight(night.nightOf);
  const slides = [];
  const add = (fields) => slides.push(slide(slides.length, fields));
  add({
    id: "intro",
    eyebrow: "Your night, wrapped",
    big: date,
    lines: [
      `Listened ${fmtDuration(s.coveredMinutes * 60000)}`,
      `${fmtClock(night.span.start, tz)} – ${fmtClock(night.span.end, tz)}`,
    ],
  });
  const grid = !s.short && night.minutes?.length ? landscapeGrid(night) : null;
  if (grid) {
    const span = `${fmtClock(night.span.start, tz)} → ${fmtClock(night.span.end, tz)}`;
    add({
      id: "landscape",
      eyebrow: "Your night as a",
      big: "mountain range",
      lines: [grid.note ? cap(grid.note) : `Bass to treble, ${span}`],
      landscape: true,
      holdSec: 7,
    });
  }
  const snoring = !s.short && s.snoreMinutesPerHour !== null;
  if (snoring) {
    const hist = history.map((h) => ({
      nightOf: h.nightOf,
      value: h.summary && !h.summary.short ? (h.summary.snoreMinutesPerHour ?? null) : null,
    }));
    add({
      id: "snore",
      eyebrow: "You snored for",
      big: String(Math.round(s.snoreMinutes)),
      unit: Math.round(s.snoreMinutes) === 1 ? "minute" : "minutes",
      lines: [
        `${fmtNum(s.snoreMinutesPerHour, 1)} min per hour`,
        ...compareUsual({ nightOf: night.nightOf, value: s.snoreMinutesPerHour }, hist),
      ],
    });
  }
  const loud = loudestSnore(night);
  if (loud) add(loudestFields(loud, tz, "The loudest moment"));
  const who = whoSnored(night);
  if (who.total) add(whoFields(who.me.count, who.partner.count));
  const busy = busiestHour(night.rows || []);
  const quiet = quietStretch(night);
  const quietLine =
    quiet.ms >= 10 * 60000
      ? `Longest quiet: ${fmtDuration(quiet.ms)} from ${fmtClock(quiet.from, tz)}`
      : null;
  if (busy) {
    add({
      id: "hours",
      eyebrow: "Busiest hour",
      big: hourRange(busy.hour),
      lines: [plural(busy.count, "sound"), quietLine].filter(Boolean),
    });
  }
  const p = s.short ? null : persona({ events: night.events, episodes: night.episodes, tz });
  if (p) add({ id: "persona", eyebrow: "Your sleep persona", big: p.name, lines: [p.line] });
  add({
    id: "outro",
    eyebrow: date,
    big: snoring ? fmtNum(s.snoreMinutesPerHour, 1) : "—",
    unit: snoring ? "min/h snoring" : "a short night",
    lines: [who.total ? whoFields(who.me.count, who.partner.count).big : null, p?.name].filter(
      Boolean,
    ),
  });
  return {
    kind: "night",
    title: `${date}, wrapped`,
    slides,
    grid,
    share: {
      title: "My night, wrapped",
      text: `My night, wrapped: ${date}${p ? `, ${p.name}` : ""}.`,
      fileBase: `night-wrapped-${night.nightOf}`,
    },
  };
}
