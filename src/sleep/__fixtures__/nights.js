/**
 * Six to seven weeks of nights (45 recordings ending 2026-12-12, Berlin) for trends, tag
 * effects, the heatmap, export round trips and the visual check. Deterministic, and built so
 * every trends state is reachable:
 * - alcohol nights snore more and have a second episode (a clear tag effect, ≥ 5 per side);
 * - side-sleep nights snore less; congestion (3 nights) and mouth tape (1) stay gated;
 * - some days have no recording (gaps), four nights are poor (a 2.5 h gap), one is too short;
 * - every fourth night has Me / Partner snore labels; detection changes after 30 nights.
 */
import { nightRecords, H, MIN } from "./night";

export const END_NIGHT = "2026-12-12";
const DAY = 86400000;

/** "2026-12-12" moved by whole days. */
export const shiftDay = (nightOf, days) => {
  const [y, m, d] = nightOf.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * DAY).toISOString().slice(0, 10);
};

const skip = (k) => k % 9 === 4 || k === 20; // days without a recording
const POOR = [7, 19, 34, 42];
const SHORT = 26;

/** Tags of recording i (0 = oldest). */
export function tagsOf(i) {
  const t = [];
  if (i % 4 === 1) t.push("tag_alcohol");
  if (i % 5 === 3) t.push("tag_sideSleep");
  if ([4, 17, 30].includes(i)) t.push("tag_congestion");
  if (i === 40) t.push("tag_mouthTape");
  return t;
}

/** One recording: its snore episodes follow its tags. */
function recording(i, nightOf) {
  const [y, m, d] = nightOf.split("-").map(Number);
  const start = Date.UTC(y, m - 1, d, 21, 20 + ((i * 7) % 40)); // 22:20–23:00 Berlin
  const tags = tagsOf(i);
  let n = 8 + ((i * 7) % 9);
  if (tags.includes("tag_alcohol")) n += 14;
  if (tags.includes("tag_sideSleep")) n = Math.max(2, n - 7);
  const episodes = [{ at: 2 * H + ((i * 13) % 50) * MIN, n }];
  if (tags.includes("tag_alcohol")) episodes.push({ at: 5 * H + 10 * MIN, n: 10 });
  const poor = POOR.includes(i);
  return nightRecords({
    id: `ses_t${String(i).padStart(2, "0")}`,
    nightOf,
    start,
    hours: i === SHORT ? 0.1 : 7 + (i % 3) * 0.5,
    gapAt: poor ? 1 * H : 3 * H,
    gapMin: poor ? 150 : 3,
    episodes,
    tags,
    configHash: i < 30 ? "abc" : "abd",
    spectrum: false,
  });
}

/** Me / Partner labels for the first 6 snore events of every fourth night (2–5 of them Me). */
function labelsOf(i, rec) {
  if (i % 4) return [];
  const me = 2 + ((i / 4) % 4);
  return rec.events
    .filter((e) => e.cls === "snore" && e.episodeId)
    .slice(0, 6)
    .map((e, k) => ({
      eventId: e.id,
      sessionId: rec.session.id,
      cls: "snore",
      verdict: k < me ? "me" : "partner",
      relabel: null,
      embedding64: null,
      at: rec.session.end,
    }));
}

/**
 * @param {{ count?: number, end?: string }} [o]
 * @returns {{ session: any, minutes: any[], events: any[], episodes: any[], gaps: any[],
 *   clips: any[], labels: any[] }[]} oldest first
 */
export function manyNights({ count = 45, end = END_NIGHT } = {}) {
  const days = [];
  for (let k = 0; days.length < count; k++) if (!skip(k)) days.push(shiftDay(end, -k));
  return days.reverse().map((nightOf, i) => {
    const rec = recording(i, nightOf);
    return { ...rec, labels: labelsOf(i, rec) };
  });
}

/** The nights as an audiochi-sleep JSON export document (import it in the app). */
export function exportDoc(nights, exportedAt = Date.UTC(2026, 11, 13, 8)) {
  const all = (k) => nights.flatMap((n) => (k === "sessions" ? [n.session] : n[k]));
  return {
    format: "audiochi-sleep",
    formatVersion: 1,
    exportedAt,
    schemaVersion: 2,
    sessions: all("sessions"),
    events: all("events").map((e) => ({ ...e, clipId: null })),
    episodes: all("episodes"),
    gaps: all("gaps"),
    minutes: all("minutes"),
    labels: all("labels"),
    tags: [],
    settings: [],
  };
}
