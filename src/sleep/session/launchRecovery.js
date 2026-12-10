/**
 * Launch recovery (04, "Heartbeat and launch recovery"). A session still "arming" or
 * "recording" at launch was killed (tab closed, OS, battery, reload). Each one is closed at its
 * last heartbeat with endReason "killed", open gaps closed there too. The newest may be offered
 * as "Continue last night" when the heartbeat is recent (session.resumeWindowMin) and its night
 * has not reached the morning (session.morningHour on the day after nightOf, in the session's
 * zone). resume() re-opens it with a "killed" gap over the missing span.
 */
import { ID_PREFIXES } from "../core/ids";
import { tzOffsetMin } from "./sessionRecord";

/** Epoch ms of `hour`:00 local time on the day after `nightOf` ("YYYY-MM-DD") in `timeZone`. */
export function morningAfter(nightOf, hour, timeZone) {
  const [y, m, d] = nightOf.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d + 1, hour);
  let t = wall - tzOffsetMin(wall, timeZone) * 60000;
  t = wall - tzOffsetMin(t, timeZone) * 60000; // second pass settles DST edges
  return t;
}

/**
 * @param {{ repos: any, clock: any, config: any, ids: any, log?: any }} deps
 */
export function createLaunchRecovery({ repos, clock, config, ids, log }) {
  const { resumeWindowMin, morningHour, minMinutes } = config.session;

  async function closeKilled(s) {
    const end = Math.max(s.start, s.lastHeartbeatAt ?? s.start);
    for (const g of await repos.gaps.open(s.id))
      await repos.gaps.put({ ...g, end: Math.max(g.start, end) });
    const short = end - s.start < minMinutes * 60000;
    const closed = await repos.sessions.update(s.id, {
      status: "closed",
      end,
      endReason: "killed",
      flags: { ...s.flags, short },
    });
    log?.warn("recovery", `closed killed session ${s.id} at ${new Date(end).toISOString()}`);
    return closed;
  }

  const canResume = (s, now) =>
    now - s.end < resumeWindowMin * 60000 &&
    now < morningAfter(s.nightOf, morningHour, s.tz || "UTC");

  return {
    /**
     * Close every orphaned session. Run once at app launch, before anything else writes.
     * @returns {Promise<{ closed: { sessionId: string, stoppedAt: number, nightOf: string }[],
     *   offer: { sessionId: string, stoppedAt: number, nightOf: string }|null }>}
     */
    async scan() {
      const closed = [];
      for (const s of await repos.sessions.withStatus(["arming", "recording"])) {
        closed.push(await closeKilled(s));
      }
      const info = (s) => ({ sessionId: s.id, stoppedAt: s.end, nightOf: s.nightOf });
      // The offer is derived from the newest session, not from what this scan closed, so a
      // second scan (a reload, React dev double effects) still offers it.
      const [newest] = await repos.sessions.list({ limit: 1 });
      const killed = newest?.status === "closed" && newest.endReason === "killed";
      const offer = killed && canResume(newest, clock.now()) ? info(newest) : null;
      return { closed: closed.map(info), offer };
    },

    /**
     * Re-open a killed session for "Continue last night": a closed "killed" gap from where it
     * stopped to now, status back to "arming". Pass the result to supervisor.start as
     * { continueSession }.
     * @returns {Promise<object>} the re-opened SessionRecord
     */
    async resume(sessionId) {
      const s = await repos.sessions.get(sessionId);
      const now = clock.now();
      const start = s.end ?? s.lastHeartbeatAt;
      const gap = {
        id: ids.next(ID_PREFIXES.gap),
        sessionId,
        start,
        end: Math.max(start, now),
        cause: "killed",
      };
      await repos.gaps.put(gap);
      log?.info("recovery", `continuing session ${sessionId}`);
      return repos.sessions.update(sessionId, {
        status: "arming",
        end: null,
        endReason: null,
        lastHeartbeatAt: now,
        flags: { ...s.flags, resumed: true },
      });
    },
  };
}
