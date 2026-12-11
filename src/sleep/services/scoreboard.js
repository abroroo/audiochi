/**
 * The home scoreboard's data (07 "Who snored", D31): the snore labels (Me / Partner) of the
 * last few nights. Labels carry their class, so only events are read to find which labels
 * belong to those nights.
 */
import { groupNights } from "../analytics/merge";

/** @param {{ repos: any }} deps */
export function createScoreboard({ repos }) {
  return {
    /**
     * @param {number} [nights] how many recent nights count as "this week"
     * @returns {Promise<{ cls: string, verdict: string }[]>}
     */
    async snoreLabels(nights = 7) {
      const sessions = (await repos.sessions.list({ limit: nights * 3 })).filter(
        (s) => s.status === "closed",
      );
      const recent = groupNights(sessions)
        .slice(0, nights)
        .flatMap((n) => n.sessions);
      const events = (await Promise.all(recent.map((s) => repos.events.bySession(s.id)))).flat();
      const snoreIds = events.filter((e) => e.cls === "snore").map((e) => e.id);
      const labels = await repos.labels.forEvents(snoreIds);
      return labels.filter((l) => l.cls === "snore");
    },
  };
}
