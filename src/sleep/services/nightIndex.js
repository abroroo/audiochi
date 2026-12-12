/**
 * Night records and summaries shared by the reports and the trends (08): every record of a
 * night's sessions, the merged summary, and summaries for many nights at once (the session's
 * stored summary when it is current, else recomputed from records).
 */
import { groupNights, nightSpan } from "../analytics/merge";
import { summarizeNight, ANALYTICS_VERSION } from "../analytics/nightSummary";

/** @param {{ repos: any, config: any }} deps */
export function createNightIndex({ repos, config }) {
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

  /** @param {{ sessions: any[] }} n one night's group */
  async function summaryOf(n) {
    const stored = n.sessions[0].summary;
    const fresh = n.sessions.length === 1 && stored?.analyticsVersion === ANALYTICS_VERSION;
    return fresh ? stored : summarize(n.sessions, await records(n.sessions));
  }

  /**
   * Closed sessions grouped into nights (newest first), each with its span and summary.
   * @param {any[]} sessions
   * @returns {Promise<any[]>} { nightOf, start, end, tz, sessions, sessionCount, summary }
   */
  async function nights(sessions) {
    const groups = groupNights(sessions.filter((s) => s.status === "closed"));
    return Promise.all(
      groups.map(async (n) => ({
        ...nightSpan(n.sessions),
        sessions: n.sessions,
        sessionCount: n.sessions.length,
        summary: await summaryOf(n),
      })),
    );
  }

  return { records, summarize, nights };
}
