/**
 * "Caught you" share card (07 "Share a clip", D32): the words on the card and where each one
 * goes on a 9:16 canvas. Pure data, so the web renderer (platform/cardDraw.web.js) and a later
 * native one draw the same card. Playful, never mean, never about health.
 */
import { localParts } from "../core/localTime";

/** Card size in px (portrait, story-friendly) and the longest video it makes. */
export const CARD = Object.freeze({ width: 720, height: 1280, maxSec: 15, fps: 30 });

/** {time} becomes "3:12 am". */
export const CAPTIONS = Object.freeze([
  "Exhibit A",
  "The defence rests",
  "Allegedly",
  "Witness statement: {time}",
  "No further questions",
  "Evidence submitted",
  "For the record",
  "Live at {time}",
  "Caught on tape",
  "The night shift",
]);

const WHO = { me: "Me", partner: "Partner", notThis: "An impostor" };

/** Speech is never offered for sharing (D33: recording or sharing someone's words can be an
 * offence, e.g. §201 StGB in Germany; California needs every party's consent). */
const SPEECH_CLASSES = ["talk"];
const SPEECH_WORDS =
  /talk|speech|speak|voice|word|said|say|sing|chat|mumbl|whisper|shout|yell|laugh/i;

/**
 * Who may share what (D33): never speech (the talk class, or a "something else" label that
 * names a voice); anything not labelled Me needs an explicit "They're OK with this" tap.
 * @param {{ cls: string, verdict: string|null, relabel?: string|null, clipId?: string|null }} row
 * @returns {{ allowed: boolean, needsOk: boolean }}
 */
export function shareRule(row) {
  const named = row.verdict === "other" && SPEECH_WORDS.test(row.relabel || "");
  const speech = SPEECH_CLASSES.includes(row.cls) || named;
  return { allowed: !!row.clipId && !speech, needsOk: row.verdict !== "me" };
}

/** "3:12 am" in the night's zone. */
export function clockAmPm(ms, tz) {
  const { h, min } = localParts(ms, tz || "UTC");
  return `${h % 12 || 12}:${String(min).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** Shrink a font size for long text, so names of up to 40 characters still fit. */
export function fitSize(text, size, maxChars) {
  const n = String(text).length;
  if (n <= maxChars) return size;
  return Math.max(Math.round(size * 0.45), Math.floor((size * maxChars) / n));
}

/**
 * @param {{ verdict: string|null, relabel: string|null, personName?: string|null,
 *   clsLabel: string, band: string|null, start: number, tz: string }} row a clip row
 *   (view/clips.js); personName names the person for a "partner" label (D51)
 * @param {{ rand?: () => number }} [opts]
 */
export function shareCardModel(row, { rand = Math.random } = {}) {
  const who =
    row.verdict === "other" && row.relabel
      ? row.relabel
      : row.verdict === "partner" && row.personName
        ? row.personName
        : WHO[row.verdict];
  const time = clockAmPm(row.start, row.tz);
  const pick = CAPTIONS[Math.min(CAPTIONS.length - 1, Math.floor(rand() * CAPTIONS.length))];
  const caption = pick.replace("{time}", time);
  const { h, min } = localParts(row.start, row.tz || "UTC");
  const stamp = `${String(h).padStart(2, "0")}${String(min).padStart(2, "0")}`;
  const whoText = who || "Mystery sleeper";
  return {
    headline: "Caught you",
    who: `Caught: ${whoText}`,
    time,
    sound: row.band ? `${row.clsLabel} · ${row.band.toLowerCase()}` : row.clsLabel,
    caption,
    tag: "audiochi sleep",
    fileBase: `caught-you-${stamp}`,
    title: "Caught you",
    text: `${caption}. ${whoText}, ${time}.`,
  };
}

const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";
const PEACH = "#ffd8b5";

/**
 * Where everything goes. Texts are centred; `pop` texts scale in during the first moments.
 * @param {ReturnType<typeof shareCardModel>} m
 */
export function cardLayout(m, size = CARD) {
  const { width: w, height: h } = size;
  const cx = w / 2;
  const pad = Math.round(w * 0.08);
  const text = (id, value, y, px, weight, color, font = SANS, extra = {}) => ({
    id,
    text: value,
    x: cx,
    y: Math.round(h * y),
    size: Math.round(px),
    font: `${weight} ${Math.round(px)}px ${font}`,
    color,
    maxWidth: w - 2 * pad,
    ...extra,
  });
  return {
    width: w,
    height: h,
    bg: "#0b0b0d",
    accent: "#fb923c",
    dim: "rgba(255,255,255,0.16)",
    texts: [
      text("caption", m.caption.toUpperCase(), 0.12, fitSize(m.caption, 34, 26), 600, PEACH, MONO),
      text("headline", m.headline, 0.23, 112, 800, "#ffffff", SANS, { pop: true }),
      text("who", m.who, 0.32, fitSize(m.who, 58, 18), 700, "#fb923c"),
      text("time", m.time, 0.45, 128, 700, "#ffffff", MONO),
      text("sound", m.sound, 0.51, fitSize(m.sound, 38, 28), 500, "rgba(255,255,255,0.7)"),
      text("tag", m.tag, 0.94, 28, 600, "rgba(255,255,255,0.55)", MONO),
    ],
    wave: { x: pad, y: Math.round(h * 0.58), w: w - 2 * pad, h: Math.round(h * 0.2), bars: 48 },
    timer: { x: cx, y: Math.round(h * 0.83), font: `500 30px ${MONO}`, color: "#ffffff99" },
  };
}
