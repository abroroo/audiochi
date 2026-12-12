/**
 * Night reports (07, 08): loads every record of a night (all its sessions), recomputes the
 * summary from records (so labels and new analytics versions show at once), and builds the
 * hour rows. Each session also keeps its own stored summary, written when it stops, for lists
 * and trends.
 */
import { nightSpan, groupNights } from "../analytics/merge";
import { sessionGaps } from "../analytics/covered";
import { countedSnore, summarizeNight, ANALYTICS_VERSION } from "../analytics/nightSummary";
import { hourly } from "../analytics/hourly";
import { summaryText } from "../analytics/text";

/** @param {{ repos: any, config: any, log?: any }} deps */
export function createReports({ repos, config, log }) {
  async function records(sessions) {
    const per = async (fn) => (await Promise.all(sessions.map((s) => fn(s.id)))).flat();
    const [minutes, events, episodes, gaps, clips] = await Promise.all([
      per(repos.minutes.bySession),
      per(repos.events.bySession),
      per(repos.episodes.bySession),
      per(repos.gaps.bySession),
      per(repos.clips.bySession),
    ]);
    const labels = await repos.labels.forEvents(events.map((e) => e.id));
    return { minutes, events, episodes, gaps, clips, labels };
  }

  const summarize = (sessions, r) => summarizeNight({ sessions, config, ...r });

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
      return {
        nightOf,
        span,
        sessions,
        gaps,
        events: r.events,
        episodes: r.episodes,
        minutes: r.minutes,
        clips: r.clips,
        labels: r.labels,
        summary,
        text: summaryText(summary, span.tz),
        rows,
        tags,
        notes,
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
      const sessions = (await repos.sessions.list({ limit: limit * 3 })).filter(
        (s) => s.status === "closed",
      );
      const nights = groupNights(sessions).slice(0, limit);
      return Promise.all(
        nights.map(async (n) => {
          const stored = n.sessions[0].summary;
          const fresh = n.sessions.length === 1 && stored?.analyticsVersion === ANALYTICS_VERSION;
          const summary = fresh ? stored : summarize(n.sessions, await records(n.sessions));
          const span = nightSpan(n.sessions);
          return { ...span, sessionCount: n.sessions.length, summary };
        }),
      ).catch((err) => {
        log?.error("reports", `recent: ${err?.message}`);
        throw err;
      });
    },
  };
}
