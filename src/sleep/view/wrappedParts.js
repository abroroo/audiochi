/**
 * Building blocks of the wrapped story (07 "Wrapped", D36): slide themes, the loudest
 * shareable snore, the busiest hour, the longest quiet stretch and "compared with your usual".
 * Pure: records in, words out.
 */
import { median } from "../analytics/stats";
import { fmtNum } from "./format";
import { shareRule } from "./shareCard";

/** One theme per slide: a deep background and a bright accent (rotates). */
export const THEMES = Object.freeze([
  { bg: "#1b0f2e", accent: "#c4b5fd" },
  { bg: "#2a1205", accent: "#fb923c" },
  { bg: "#04201a", accent: "#6ee7b7" },
  { bg: "#240a18", accent: "#f9a8d4" },
  { bg: "#061a2c", accent: "#7dd3fc" },
  { bg: "#211a03", accent: "#fde047" },
  { bg: "#0b0b0d", accent: "#fb923c" },
  { bg: "#0d1424", accent: "#a5b4fc" },
]);

/** Player seconds per slide; clip slides last as long as their clip (capped). */
export const HOLD_SEC = 5;
export const CLIP_MAX_SEC = 8;

/** @returns {any} a slide with its theme, by position */
export function slide(i, fields) {
  const base = { holdSec: HOLD_SEC, clip: null, lines: [], unit: "", eyebrow: "" };
  return { ...base, ...fields, theme: THEMES[i % THEMES.length] };
}

const BAND_RANK = { quiet: 0, light: 1, loud: 2, veryLoud: 3 };
const loudness = (e) =>
  (BAND_RANK[e.band] ?? 0) * 1000 + (Number.isFinite(e.peakSnrDb) ? e.peakSnrDb : 0) + secOf(e);
const secOf = (e) => Math.max(0, e.end - e.start) / 1000;

/**
 * The loudest snore, preferring one with a kept clip that may ever be shared (never speech,
 * D33). Each event gets `clip` (its clip record or null) and `label` (its label or null).
 * @param {{ events: any[], clips: any[], labels: any[] }} night
 */
export function loudestSnore({ events, clips, labels }) {
  const clipOf = new Map(clips.map((c) => [c.id, c]));
  const labelOf = new Map(labels.map((l) => [l.eventId, l]));
  const snore = events
    .filter((e) => e.cls === "snore" && !e.suppressed)
    .map((e) => ({ ...e, clip: clipOf.get(e.clipId) || null, label: labelOf.get(e.id) || null }));
  if (!snore.length) return null;
  const ruleOf = (e) =>
    shareRule({
      cls: e.cls,
      clipId: e.clipId,
      verdict: e.label?.verdict ?? null,
      relabel: e.label?.relabel,
    });
  const playable = snore.filter((e) => e.clip && ruleOf(e).allowed);
  const pool = playable.length ? playable : snore;
  return pool.reduce((a, b) => (loudness(b) > loudness(a) ? b : a));
}

/** @returns {{ hour: number, count: number }|null} the local hour with the most sounds */
export function busiestHour(rows) {
  let best = null;
  for (const r of rows) {
    const count = r.events.filter((e) => !e.suppressed).length;
    if (count && (!best || count > best.count)) best = { hour: r.hour, count };
  }
  return best;
}

/**
 * Longest stretch with no sound while listening (coverage gaps break it).
 * @returns {{ ms: number, from: number }}
 */
export function quietStretch({ span, events, gaps }) {
  const blockers = [...events.filter((e) => !e.suppressed), ...gaps].sort(
    (a, b) => a.start - b.start,
  );
  let cursor = span.start;
  let best = { ms: 0, from: span.start };
  const consider = (until) => {
    if (until - cursor > best.ms) best = { ms: until - cursor, from: cursor };
  };
  for (const b of blockers) {
    consider(b.start);
    cursor = Math.max(cursor, b.end);
  }
  consider(span.end);
  return best;
}

/**
 * "2× your usual" against the median of other nights (needs 3), and "your quietest night
 * this week" against the nights of the 7 days up to this one.
 * @param {{ nightOf: string, value: number }} me snore min/h of this night
 * @param {{ nightOf: string, value: number|null }[]} history other recent nights
 * @returns {string[]}
 */
export function compareUsual(me, history) {
  const others = history.filter((h) => h.nightOf !== me.nightOf && h.value !== null);
  const out = [];
  const usual = others.length >= 3 ? median(others.map((h) => h.value)) : null;
  if (usual !== null && usual > 0) {
    const r = me.value / usual;
    if (r >= 1.25) out.push(`${fmtNum(r, r >= 3 ? 0 : 1).replace(/\.0$/, "")}× your usual`);
    else if (r <= 0.8) out.push(`${Math.round((1 - r) * 100)} % below your usual`);
    else out.push("Right on your usual");
  }
  const week = others.filter(
    (h) => h.nightOf < me.nightOf && daysBetween(h.nightOf, me.nightOf) < 7,
  );
  if (week.length >= 2) {
    if (week.every((h) => h.value > me.value)) out.push("Your quietest night this week");
    else if (week.every((h) => h.value < me.value)) out.push("Your loudest night this week");
  }
  return out;
}

const dayMs = (d) => {
  const [y, m, day] = String(d).split("-").map(Number);
  return Date.UTC(y, m - 1, day);
};
const daysBetween = (a, b) => Math.round((dayMs(b) - dayMs(a)) / 86400000);

/** "02:00–03:00" */
export const hourRange = (h) =>
  `${String(h).padStart(2, "0")}:00–${String((h + 1) % 24).padStart(2, "0")}:00`;

/** The clip a slide plays, with what consent needs to know (D33). */
export function clipRef(e) {
  return {
    clipId: e.clip.id,
    eventId: e.id,
    cls: e.cls,
    verdict: e.label?.verdict ?? null,
    relabel: e.label?.relabel ?? null,
    durationSec: e.clip.durationSec || CLIP_MAX_SEC,
  };
}
