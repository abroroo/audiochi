/**
 * What the morning review writes (07 "Morning review"): clip labels, night tags and notes.
 * Tags go on every session of the night; notes live on its first session (≤ 500 chars, 06).
 */

const MAX_NOTES = 500;

/** @param {{ repos: any, clock: any }} deps */
export function createNightEdits({ repos, clock }) {
  const sessionsOf = async (nightOf) =>
    (await repos.sessions.byNight(nightOf)).sort((a, b) => a.start - b.start);

  return {
    /**
     * @param {{ id: string, sessionId: string, cls: string }} event
     * @param {"me"|"partner"|"notThis"|"other"} verdict
     * @param {string|null} [relabel] the name for "something else"
     */
    label: (event, verdict, relabel = null) =>
      repos.labels.set({
        eventId: event.id,
        sessionId: event.sessionId,
        cls: event.cls,
        verdict,
        relabel,
        at: clock.now(),
      }),
    unlabel: (eventId) => repos.labels.remove(eventId),
    async setTags(nightOf, tagIds) {
      const unique = [...new Set(tagIds)];
      for (const s of await sessionsOf(nightOf))
        await repos.sessions.update(s.id, { tags: unique });
      return unique;
    },
    async setNotes(nightOf, notes) {
      const [first] = await sessionsOf(nightOf);
      if (!first) return "";
      const text = String(notes || "").slice(0, MAX_NOTES);
      await repos.sessions.update(first.id, { notes: text });
      return text;
    },
  };
}
