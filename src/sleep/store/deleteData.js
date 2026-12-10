/**
 * Deleting a night or everything (01 "You can delete everything"; 09 "Privacy"): clip files
 * first, then records, so a crash half-way leaves orphan files (retention removes them), never
 * records that point at nothing.
 */
import { STORES } from "./schema";
import { prefixRange } from "./keys";

const PER_SESSION = [STORES.EVENTS, STORES.EPISODES, STORES.GAPS, STORES.CLIPS];

/**
 * @param {{ recordStore: any, clipStore: any, repos: any }} deps
 */
export function createDataDeletion({ recordStore, clipStore, repos }) {
  async function deleteSession(id) {
    for (const c of await repos.clips.bySession(id)) await clipStore.remove(c.id);
    const events = await repos.events.bySession(id);
    for (const e of events) await recordStore.delete(STORES.LABELS, e.id);
    for (const store of PER_SESSION) {
      await recordStore.deleteRange(store, "bySession", prefixRange([id]));
    }
    await recordStore.deleteRange(STORES.MINUTES, null, prefixRange([id]));
    await recordStore.deleteRange(STORES.LOGS, null, prefixRange([id]));
    await recordStore.delete(STORES.SESSIONS, id);
  }

  return {
    /** @returns {Promise<number>} sessions deleted */
    async deleteNight(nightOf) {
      await repos.flush();
      const sessions = await repos.sessions.byNight(nightOf);
      for (const s of sessions) await deleteSession(s.id);
      return sessions.length;
    },
    /** Every record and clip file. Settings that are not data (onboarding) are kept. */
    async deleteAll({ keepSettings = [] } = {}) {
      await repos.flush();
      for (const id of await clipStore.list()) await clipStore.remove(id);
      const kept = await Promise.all(keepSettings.map((k) => repos.settings.get(k)));
      for (const store of Object.values(STORES)) {
        if (store !== STORES.META) await recordStore.clear(store);
      }
      await Promise.all(
        keepSettings.map((k, i) => (kept[i] === undefined ? null : repos.settings.set(k, kept[i]))),
      );
    },
  };
}
