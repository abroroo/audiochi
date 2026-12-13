/**
 * Clip list model (07 "Clip review"): events with their clip and label, sorted by time,
 * filtered by class, unlabelled first in review mode. Events without a kept recording show
 * the "no recording" state when the list includes them.
 */
import { personName, personOf } from "../analytics/people";
import { BAND_LABELS, classMeta } from "./classes";
import { fmtClock, fmtSpan } from "./format";

/** "partner" is another person (D51); rows carry the person's own name in `personName`. */
export const VERDICT_TEXT = Object.freeze({
  me: "Me",
  partner: "Someone else",
  notThis: "Not this",
  other: "Something else",
});

/** Filters offered above the list (class groups). */
export const CLIP_FILTERS = Object.freeze([
  { key: "all", label: "All" },
  { key: "snore", label: "Snore" },
  { key: "cough", label: "Cough" },
  { key: "talk", label: "Talk" },
  { key: "rest", label: "Other" },
]);

const MAIN = ["snore", "cough", "talk"];
const passes = (filter, cls) =>
  filter === "all" || (filter === "rest" ? !MAIN.includes(cls) : cls === filter);

/**
 * @param {any} night engine.reports.night() (its `people` name the people, D51)
 * @param {{ filter?: string, review?: boolean, withoutClips?: boolean }} [opts]
 */
export function clipRows(night, { filter = "all", review = false, withoutClips = false } = {}) {
  const clips = new Map(night.clips.map((c) => [c.id, c]));
  const labels = new Map(night.labels.map((l) => [l.eventId, l]));
  const tz = night.span.tz;
  const rows = night.events
    .filter((e) => !e.suppressed && passes(filter, e.cls))
    .filter((e) => withoutClips || (e.clipId && clips.has(e.clipId)))
    .sort((a, b) => a.start - b.start)
    .map((e) => {
      const clip = e.clipId ? clips.get(e.clipId) : null;
      const label = labels.get(e.id) || null;
      const meta = classMeta(e.cls);
      const pid = personOf(label);
      const person = pid ? personName(night.people, pid) : null;
      return {
        id: e.id,
        event: { id: e.id, sessionId: e.sessionId, cls: e.cls },
        time: fmtClock(e.start, tz),
        start: e.start,
        tz,
        cls: e.cls,
        clsLabel: meta.label,
        letter: meta.letter,
        color: meta.color,
        band: e.cls === "snore" && e.band ? BAND_LABELS[e.band] : null,
        duration: `${Math.max(1, Math.round((e.end - e.start) / 1000))} s`,
        clipId: clip ? clip.id : null,
        clipState: clip ? "ready" : "noClip",
        starred: !!clip?.starred,
        verdict: label?.verdict ?? null,
        relabel: label?.relabel ?? null,
        personId: pid,
        personName: person,
        verdictText: label
          ? label.verdict === "other" && label.relabel
            ? label.relabel
            : person || VERDICT_TEXT[label.verdict]
          : null,
      };
    });
  if (review) rows.sort((a, b) => (a.verdict ? 1 : 0) - (b.verdict ? 1 : 0));
  return rows;
}

/** Long lists (every snore of a night) show a page at a time. */
export const CLIP_PAGE = 20;

/** @returns {{ rows: any[], more: number }} the first `limit` rows and how many are hidden */
export function pageRows(rows, limit = CLIP_PAGE) {
  return { rows: rows.slice(0, limit), more: Math.max(0, rows.length - limit) };
}

/** "3 of 12 labelled" for the list header. */
export function reviewProgress(rows) {
  const done = rows.filter((r) => r.verdict).length;
  return `${done} of ${rows.length} labelled`;
}

/**
 * Clip rows under their snoring stretch (D50), so ten minutes of snoring reads as one stretch
 * with a few sample clips, not as unrelated 8-second snores. Rows outside every stretch keep
 * their own place in time order, in groups without a title.
 * @param {any[]} rows clipRows() in time order
 * @param {{ start: number, end: number, ms: number, events: any[] }[]} stretches
 * @param {string} tz
 * @returns {{ key: string, title: string|null, detail: string|null, rows: any[] }[]}
 */
export function clipGroups(rows, stretches, tz) {
  const stretchOf = new Map();
  for (const s of stretches) for (const e of s.events) stretchOf.set(e.id, s);
  const groups = [];
  for (const row of rows) {
    const s = stretchOf.get(row.id) || null;
    const last = groups[groups.length - 1];
    if (last && last.stretch === s) {
      last.rows.push(row);
      continue;
    }
    groups.push({
      key: s ? `s${s.start}` : `r${row.id}`,
      stretch: s,
      title: s ? `Snoring ${fmtClock(s.start, tz)}–${fmtClock(s.end, tz)}` : null,
      detail: s ? fmtSpan(s.ms) : null,
      rows: [row],
    });
  }
  return groups.map(({ stretch: _s, ...g }) => g);
}
