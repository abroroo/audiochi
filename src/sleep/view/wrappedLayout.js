/**
 * Wrapped story on a 9:16 canvas (07 "Wrapped", D36, D37): where each slide's words go, the
 * video timeline (≤ 30 s, clip audio on clip slides, silence elsewhere) and what sharing needs
 * (D33: never speech; an OK when a clip is not labelled Me; or leave clips out).
 */
import { fitSize, shareRule } from "./shareCard";
import { CLIP_MAX_SEC } from "./wrappedParts";

export const STORY = Object.freeze({ width: 720, height: 1280, fps: 30, maxSec: 30 });

const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";
const LINE = "rgba(255,255,255,0.8)";
const TAG = "rgba(255,255,255,0.55)";

/**
 * @param {any} s a slide (view/wrapped.js)
 * @param {{ width: number, height: number }} [size]
 * @param {{ withClip?: boolean }} [opts] false draws no waveform (clips left out)
 */
export function slideLayout(s, size = STORY, { withClip = true } = {}) {
  const { width: w, height: h } = size;
  const pad = Math.round(w * 0.09);
  const text = (id, value, y, px, weight, color, font, delay) => ({
    id,
    text: value,
    x: pad,
    y: Math.round(h * y),
    size: Math.round(px),
    font: `${weight} ${Math.round(px)}px ${font}`,
    color,
    maxWidth: w - 2 * pad,
    align: "left",
    delay,
  });
  // a landscape slide (D38) puts its words above and below the terrain
  const land = !!s.landscape;
  const [eyeY, bigY, lineY] = land ? [0.1, 0.17, 0.88] : [0.2, 0.33, 0.52];
  const bigSize = fitSize(s.big, land ? 96 : 132, 9);
  const accent = s.theme.accent;
  const eyebrow = s.eyebrow.toUpperCase();
  const texts = [
    text("eyebrow", eyebrow, eyeY, fitSize(eyebrow, 30, 30), 700, accent, MONO, 0),
    text("big", s.big, bigY, bigSize, 800, "#ffffff", SANS, 0.12),
  ];
  const unitY = bigY + bigSize / h + 0.03;
  if (s.unit) texts.push(text("unit", s.unit, unitY, 44, 700, accent, SANS, 0.24));
  s.lines.forEach((line, i) => {
    const px = fitSize(line, 34, 34);
    texts.push(text(`line${i}`, line, lineY + i * 0.05, px, 500, LINE, SANS, 0.36 + i * 0.1));
  });
  texts.push(text("tag", "audiochi sleep", 0.94, 26, 700, TAG, MONO, 0));
  const clip = withClip && s.clip;
  return {
    width: w,
    height: h,
    bg: s.theme.bg,
    accent: s.theme.accent,
    dim: "rgba(255,255,255,0.18)",
    texts,
    wave: clip
      ? { x: pad, y: Math.round(h * 0.66), w: w - 2 * pad, h: Math.round(h * 0.14), bars: 40 }
      : null,
    segments: { x: pad / 2, y: Math.round(h * 0.035), w: w - pad, h: 6, gap: 8 },
    art: land ? { x: 0, y: Math.round(h * 0.25), w, h: Math.round(h * 0.58) } : null,
  };
}

/**
 * Video timeline: clip slides last as long as their clip (≤ 8 s), others `slideSec`; when the
 * story is longer than `maxSec`, the other slides shrink (to `minSec`), then the clips.
 * @param {any[]} slides
 * @param {{ maxSec?: number, slideSec?: number, minSec?: number, withClips?: boolean }} [o]
 * @returns {{ parts: { start: number, dur: number, clip: boolean }[], total: number }}
 */
export function wrappedTimeline(slides, o = {}) {
  const { maxSec = STORY.maxSec, slideSec = 3, minSec = 2, withClips = true } = o;
  const isClip = (s) => withClips && !!s.clip;
  const clipDur = (s) => Math.min(CLIP_MAX_SEC, s.clip.durationSec) + 0.5;
  let durs = slides.map((s) => (isClip(s) ? clipDur(s) : slideSec));
  const sum = (xs) => xs.reduce((t, x) => t + x, 0);
  const clipTotal = sum(durs.filter((_, i) => isClip(slides[i])));
  const plain = slides.length - slides.filter(isClip).length;
  if (sum(durs) > maxSec && plain) {
    const each = Math.max(minSec, (maxSec - clipTotal) / plain);
    durs = durs.map((d, i) => (isClip(slides[i]) ? d : each));
  }
  if (sum(durs) > maxSec && clipTotal) {
    const k = Math.max(0, maxSec - (sum(durs) - clipTotal)) / clipTotal;
    durs = durs.map((d, i) => (isClip(slides[i]) ? d * k : d));
  }
  let at = 0;
  const parts = durs.map((dur, i) => {
    const p = { start: at, dur: Math.round(dur * 100) / 100, clip: isClip(slides[i]) };
    at += p.dur;
    return p;
  });
  return { parts, total: Math.round(at * 100) / 100 };
}

/**
 * What sharing the story needs (D33): its clips (never speech), and whether any of them is
 * not labelled Me, so the person is asked once "They're OK with this" (or leaves clips out).
 * @returns {{ clips: any[], needsOk: boolean }}
 */
export function wrappedConsent(slides) {
  const clips = slides.map((s) => s.clip).filter((c) => c && shareRule(c).allowed);
  return { clips, needsOk: clips.some((c) => shareRule(c).needsOk) };
}

/** The slides as they go into a video: clips that may not be shared are dropped (D33). */
export function shareableSlides(slides, withClips) {
  const drop = (s) => s.clip && (!withClips || !shareRule(s.clip).allowed);
  return slides.map((s) => (drop(s) ? { ...s, clip: null } : s));
}
