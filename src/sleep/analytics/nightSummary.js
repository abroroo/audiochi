/**
 * Night summary (08, "Night summary"): every metric over covered time, from records alone, so
 * it can be recomputed at any time (a new analytics version, a label added, an import). The
 * same function summarises one session or a merged night of several sessions.
 */
import { coveredTime } from "./covered";
import { median, ratio, round, sumBy } from "./stats";
import { snorePeakHour } from "./hourly";
import { longestStretch, snoreStretches, stretchMs } from "./stretches";

/**
 * Bump when a formula changes, so stored summaries are recomputed.
 * 2: snoring time counts whole stretches, not seconds of sound (D50).
 */
export const ANALYTICS_VERSION = 2;

const durSec = (e) => Math.max(0, e.end - e.start) / 1000;

/**
 * Snore events that count for the metrics: not suppressed, and members of an episode when
 * metrics.snoreRequiresEpisode is on (D10).
 */
export function countedSnore(events, config) {
  const needEpisode = config.metrics.snoreRequiresEpisode;
  return events.filter((e) => e.cls === "snore" && !e.suppressed && (!needEpisode || e.episodeId));
}

/** good / fair / poor from coverage and unknown share (08). */
export function qualityOf(coveragePct, unknownPct, config) {
  if (coveragePct === null) return "poor";
  if (coveragePct >= 90 && (unknownPct ?? 0) < 30) return "good";
  return coveragePct >= config.report.lowCoveragePct ? "fair" : "poor";
}

/**
 * @param {{ sessions: any[], minutes: any[], events: any[], episodes: any[], gaps: any[],
 *   labels?: any[], config: any }} night
 * @returns {object} a NightSummary
 */
export function summarizeNight({ sessions, minutes, events, episodes, gaps, labels = [], config }) {
  const wallMs = sumBy(sessions, (s) => coveredTime(s, []).wallMs);
  const gapMs = sumBy(
    sessions,
    (s) =>
      coveredTime(
        s,
        gaps.filter((g) => g.sessionId === s.id),
      ).gapMs,
  );
  const coveredSec = sumBy(minutes, (m) => m.coveredSec);
  const coveredH = coveredSec / 3600;
  const live = events.filter((e) => !e.suppressed);
  const snore = countedSnore(events, config);
  const snoreSoundSec = sumBy(snore, durSec);
  const stretches = snoreStretches(snore, episodes);
  const snoreSec = stretchMs(stretches) / 1000;
  const longestRun = longestStretch(stretches);
  const loudSec = sumBy(
    snore.filter((e) => e.band === "loud" || e.band === "veryLoud"),
    durSec,
  );
  const of = (cls) => live.filter((e) => e.cls === cls);
  const longest = Math.max(0, ...episodes.map((e) => (e.end ?? e.start) - e.start));
  const coveragePct = wallMs > 0 ? Math.min(100, (coveredSec * 1000 * 100) / wallMs) : null;
  const unknown = ratio(
    sumBy(minutes, (m) => m.windowsUnknown),
    sumBy(minutes, (m) => m.windowsClassified),
  );
  const unknownPct = unknown === null ? null : unknown * 100;
  const me = labels.filter((l) => l.verdict === "me").length;
  const tz = sessions[0]?.tz || "UTC";
  return {
    analyticsVersion: ANALYTICS_VERSION,
    configHash: sessions[0]?.configHash ?? null,
    wallMinutes: round(wallMs / 60000, 1),
    gapMinutes: round(gapMs / 60000, 1),
    coveredMinutes: round(coveredSec / 60, 1),
    coveragePct: round(coveragePct, 1),
    snoreMinutesPerHour: coveredH > 0 ? round(snoreSec / 60 / coveredH, 2) : null,
    loudSnorePct: snoreSoundSec > 0 ? round((loudSec * 100) / snoreSoundSec, 1) : null,
    // snoring time: whole stretches, short pauses between breaths included (D50)
    snoreMinutes: round(snoreSec / 60, 2),
    snoreSoundMinutes: round(snoreSoundSec / 60, 2),
    snoreStretches: stretches.length,
    longestStretchMin: round((longestRun?.ms ?? 0) / 60000, 2),
    longestStretchAt: longestRun ? longestRun.start : null,
    snoreEpisodes: episodes.length,
    longestEpisodeMin: round(longest / 60000, 1),
    coughCount: of("cough").length,
    talkMinutes: round(sumBy(of("talk"), durSec) / 60, 2),
    alarmCount: of("alarm").length,
    eventCount: live.length,
    noiseFloorDb: round(median(minutes.filter((m) => m.coveredSec > 0).map((m) => m.floorDb)), 1),
    unknownPct: round(unknownPct, 1),
    confirmedPct: labels.length ? round((me * 100) / labels.length, 1) : null,
    labelledCount: labels.length,
    suppressedCount: events.length - live.length,
    firstSnoreAt: snore.length ? Math.min(...snore.map((e) => e.start)) : null,
    snorePeakHour: snorePeakHour(snore, tz),
    quality: qualityOf(coveragePct, unknownPct, config),
    short: wallMs < config.session.minMinutes * 60000,
  };
}
