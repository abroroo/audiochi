/**
 * Night reports (07, 08): loads every record of a night (all its sessions), recomputes the
 * summary from records (so labels and new analytics versions show at once), and builds the
 * hour rows. Each session also keeps its own stored summary, written when it stops, for lists
 * and trends.
 */
import { nightSpan } from "../analytics/merge";
import { sessionGaps } from "../analytics/covered";
import { countedSnore } from "../analytics/nightSummary";
import { snoreStretches } from "../analytics/stretches";
import { hourly } from "../analytics/hourly";
import { summaryText } from "../analytics/text";
import { leftOut } from "../analytics/trends";
import { median } from "../analytics/stats";
import { createNightIndex } from "./nightIndex";

/** Tile metrics that get a "usual" value: the median of the 7 nights before (08). */
export const USUAL_FIELDS = Object.freeze([
  "snoreMinutes",
  "snoreMinutesPerHour",
  "loudSnorePct",
  "snoreEpisodes",
  "coughCount",
  "talkMinutes",
]);
const USUAL_NIGHTS = 7;
const USUAL_MIN = 3;

/**
 * @param {{ repos: any, config: any, log?: any, people?: { list(): Promise<any[]> } }} deps
 *   people: names the people in a night's labels (D51)
 */
export function createReports({ repos, config, log, people }) {
  const index = createNightIndex({ repos, config });
  const { records, summarize } = index;

  /** Medians of up to 7 usable nights before `nightOf`, or null with fewer than 3. */
  async function usual(nightOf) {
    const before = await repos.sessions.inNights({ to: nightOf, toOpen: true });
    const recent = before.sort((a, b) => b.start - a.start).slice(0, USUAL_NIGHTS * 3);
    const nights = (await index.nights(recent)).filter((n) => !leftOut(n)).slice(0, USUAL_NIGHTS);
    if (nights.length < USUAL_MIN) return null;
    const out = { nights: nights.length };
    for (const f of USUAL_FIELDS) out[f] = median(nights.map((n) => n.summary[f]));
    return out;
  }

  return {
    /**
     * Everything the report page needs for one night, or null when there is no such night.
     * @param {string} nightOf "YYYY-MM-DD"
     */
    async night(nightOf) {
      const sessions = (await repos.sessions.byNight(nightOf)).sort((a, b) => a.start - b.start);
      if (!sessions.length) return null;
      const r = await records(sessions);
      const span = nightSpan(sessions);
      const gaps = sessions.flatMap((s) =>
        sessionGaps(
          s,
          r.gaps.filter((g) => g.sessionId === s.id),
        ),
      );
      const summary = summarize(sessions, r);
      const snore = countedSnore(r.events, config);
      const rows = hourly({ span, events: r.events, gaps, episodes: r.episodes, snore });
      const tags = [...new Set(sessions.flatMap((s) => s.tags || []))];
      const notes = sessions.map((s) => s.notes).find(Boolean) || "";
      const typical = await usual(nightOf).catch(() => null);
      const folks = (await people?.list().catch(() => [])) ?? [];
      return {
        nightOf,
        span,
        sessions,
        gaps,
        events: r.events,
        episodes: r.episodes,
        stretches: snoreStretches(snore, r.episodes),
        minutes: r.minutes,
        clips: r.clips,
        labels: r.labels,
        people: folks,
        summary,
        text: summaryText(summary, span.tz),
        rows,
        tags,
        notes,
        usual: typical,
      };
    },

    /** Store a session's own summary (called when it stops). */
    async storeSummary(sessionId) {
      const s = await repos.sessions.get(sessionId);
      if (!s) return null;
      const summary = summarize([s], await records([s]));
      await repos.sessions.update(sessionId, { summary });
      return summary;
    },

    /**
     * Recent nights, newest first, with a summary each (stored one when current, else
     * recomputed).
     * @returns {Promise<{ nightOf: string, start: number, end: number, tz: string,
     *   sessionCount: number, summary: any }[]>}
     */
    async recent(limit = 7) {
      const sessions = await repos.sessions.list({ limit: limit * 3 });
      const nights = await index.nights(sessions).catch((err) => {
        log?.error("reports", `recent: ${err?.message}`);
        throw err;
      });
      return nights.slice(0, limit).map(({ sessions: _s, ...n }) => n);
    },
  };
}
