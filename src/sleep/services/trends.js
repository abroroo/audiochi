/**
 * Trends data (08 "Trends"): the nights of a date range with their summaries, tags and
 * who-snored label counts, and the hour-of-night heatmap rows (which read minutes and snore
 * events, so they are loaded separately and only for the nights shown).
 */
import { countedSnore } from "../analytics/nightSummary";
import { heatmapRow } from "../analytics/heatmap";
import { createNightIndex } from "./nightIndex";

/** @param {{ repos: any, config: any }} deps */
export function createTrends({ repos, config }) {
  const index = createNightIndex({ repos, config });

  /** Me / Partner snore labels per session id. */
  async function whoBySession() {
    const map = new Map();
    for (const l of await repos.labels.byClass("snore")) {
      const c = map.get(l.sessionId) || { me: 0, partner: 0 };
      if (l.verdict === "me" || l.verdict === "partner") c[l.verdict]++;
      map.set(l.sessionId, c);
    }
    return map;
  }

  return {
    /**
     * Nights whose date lies in [from, to], oldest first.
     * @param {{ from: string, to: string }} range "YYYY-MM-DD", inclusive
     * @returns {Promise<{ nightOf: string, start: number, end: number, tz: string,
     *   sessionCount: number, summary: any, tags: string[],
     *   who: { me: number, partner: number } }[]>}
     */
    async nights({ from, to }) {
      const [sessions, who] = await Promise.all([
        repos.sessions.inNights({ from, to }),
        whoBySession(),
      ]);
      const nights = await index.nights(sessions);
      return nights.reverse().map(({ sessions: list, ...n }) => ({
        ...n,
        tags: [...new Set(list.flatMap((s) => s.tags || []))],
        who: list.reduce(
          (acc, s) => {
            const c = who.get(s.id);
            return c ? { me: acc.me + c.me, partner: acc.partner + c.partner } : acc;
          },
          { me: 0, partner: 0 },
        ),
      }));
    },

    /**
     * Heatmap rows for the nights in [from, to], oldest first.
     * @param {{ from: string, to: string }} range
     */
    async heatmap({ from, to }) {
      const sessions = (await repos.sessions.inNights({ from, to })).filter(
        (s) => s.status === "closed",
      );
      const byNight = new Map();
      for (const s of sessions) byNight.set(s.nightOf, [...(byNight.get(s.nightOf) || []), s]);
      const opts = {
        startHour: config.trends.heatmapStartHour,
        endHour: config.trends.heatmapEndHour,
      };
      const rows = await Promise.all(
        [...byNight.entries()].map(async ([nightOf, list]) => {
          const per = async (fn) => (await Promise.all(list.map((s) => fn(s.id)))).flat();
          const [minutes, events] = await Promise.all([
            per(repos.minutes.bySession),
            per(repos.events.bySession),
          ]);
          const snore = countedSnore(events, config);
          return heatmapRow({ nightOf, tz: list[0].tz, minutes, snore }, opts);
        }),
      );
      return rows.sort((a, b) => (a.nightOf < b.nightOf ? -1 : 1));
    },
  };
}
