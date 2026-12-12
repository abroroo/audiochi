/**
 * A bundled demo night for the landing page: deterministic, made up, and shaped like the
 * records the sleep logger stores (per-minute mel spectra, events, labels). It feeds the same
 * pure view code the night report uses (landscapeGrid, whoView), so the demo is drawn by the
 * real renderer, not a mock-up. Nothing here touches the browser.
 */
import { encodeSpectrum } from "../../sleep/analytics/spectrum";

const MIN = 60000;
const BANDS = 32;
const RANGE = { minDb: -100, maxDb: 0 };
export const DEMO_TZ = "Europe/Berlin";
export const DEMO_NIGHT_OF = "2026-12-10";
const START = Date.UTC(2026, 11, 10, 22, 12); // 23:12 Berlin
const END = Date.UTC(2026, 11, 11, 5, 48); // 06:48 Berlin
/** Berlin clock time on the night → epoch ms (Berlin is UTC+1 in December). */
const at = (h, m) => Date.UTC(2026, 11, h < 12 ? 11 : 10, h, m) - 60 * MIN;

/** Small seeded PRNG (mulberry32): the same night on every load and in every test. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Snore episodes: [from, to, peak loudness 0..1, who]. */
const EPISODES = [
  [at(0, 34), at(1, 2), 0.55, "partner"],
  [at(2, 16), at(3, 9), 1, "me"],
  [at(4, 27), at(4, 51), 0.7, "partner"],
];
const COUGHS = [at(1, 47), at(1, 48), at(3, 41)];
const TALK = [at(5, 12), at(5, 13)];
const GAP = [at(2, 0), at(2, 4)]; // phone call: not listening

/** One minute's mel profile in dB, bass first. */
function spectrumAt(t, rand) {
  const breath = 0.5 + 0.5 * Math.sin(t / (MIN * 11)); // slow drift of the room
  const db = [];
  const ep = EPISODES.find(([a, b]) => t >= a && t < b);
  // snoring swells and fades across an episode, with breath-to-breath wobble
  const swell = ep ? ep[2] * Math.sin((Math.PI * (t - ep[0])) / (ep[1] - ep[0])) ** 0.6 : 0;
  const snore = ep ? swell * (0.75 + 0.25 * rand()) : 0;
  const cough = COUGHS.some((c) => t >= c && t < c + MIN);
  const talk = TALK.some((c) => t >= c && t < c + MIN);
  for (let b = 0; b < BANDS; b++) {
    let v = -74 - b * 0.75 + breath * 3 * Math.max(0, 1 - b / 10) + (rand() - 0.5) * 2.5;
    if (snore) {
      const body = Math.max(0, 1 - b / 15) * 34;
      const harmonics = b % 4 === 2 ? 6 * Math.max(0, 1 - b / 20) : 0;
      v += snore * (body + harmonics);
    }
    if (cough) v += 20 * Math.exp(-(((b - 15) / 7) ** 2));
    if (talk) v += 14 * Math.exp(-(((b - 11) / 5) ** 2)) + 8 * Math.exp(-(((b - 20) / 3) ** 2));
    db.push(v);
  }
  return encodeSpectrum(db, RANGE);
}

function eventsOf() {
  const events = [];
  const labels = [];
  const add = (cls, start, sec, extra = {}) => {
    const id = `demo_${events.length}`;
    events.push({ id, start, end: start + sec * 1000, cls, band: "light", clipId: null,
      suppressed: false, ...extra });
    return id;
  };
  EPISODES.forEach(([a, b, peak, who], k) => {
    for (let t = a, i = 0; t < b; t += MIN, i++) {
      const f = Math.sin((Math.PI * (t - a)) / (b - a)) * peak;
      const band = f > 0.85 ? "veryLoud" : f > 0.6 ? "loud" : "light";
      const id = add("snore", t + 5000, 40, { band, episodeId: `demo_ep${k}` });
      // some snores labelled, as a person would after a few mornings
      if (i % (who === "me" ? 2 : 3) === 0) labels.push({ eventId: id, cls: "snore", verdict: who });
    }
  });
  COUGHS.forEach((c) => add("cough", c + 12000, 2));
  TALK.forEach((c) => add("talk", c + 8000, 30));
  return { events, labels };
}

/**
 * The demo night in the shape `landscapeGrid` and `whoView` read (engine.reports.night()).
 * @returns {{ nightOf: string, span: { start: number, end: number, tz: string },
 *   minutes: any[], events: any[], clips: any[], labels: any[] }}
 */
export function demoNight() {
  const rand = rng(20261210);
  const minutes = [];
  for (let t = START; t < END; t += MIN) {
    if (t >= GAP[0] && t < GAP[1]) continue;
    minutes.push({ t, coveredSec: 60, spectrum: spectrumAt(t, rand) });
  }
  return {
    nightOf: DEMO_NIGHT_OF,
    span: { start: START, end: END, tz: DEMO_TZ },
    minutes,
    ...eventsOf(),
    clips: [],
  };
}
