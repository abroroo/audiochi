/**
 * Retention (06, "Retention"), run when a night stops and at app launch: delete expired
 * unstarred clips, keep clip bytes under retention.maxClipMb (oldest unstarred first), remove
 * orphan files and records whose file is missing (unlinking their events), and trim each
 * session's persisted log. Files are deleted before records, so a crash leaves orphan files
 * (cleaned next time), never records that point at nothing.
 */
import { ERROR_CODES } from "../core/errors";

const MB = 1024 * 1024;

/**
 * @param {{ repos: any, clipStore: any, clock: any, config: any, log?: any }} deps
 */
export function createRetention({ repos, clipStore, clock, config, log }) {
  const unlink = (eventId) =>
    repos.events.patch(eventId, { clipId: null }).catch((err) => {
      if (err?.code !== ERROR_CODES.NOT_FOUND) throw err;
    });

  async function removeClip(c) {
    await clipStore.remove(c.id);
    await repos.clips.remove(c.id);
    await unlink(c.eventId);
  }

  async function overCap() {
    const cap = config.retention.maxClipMb * MB;
    const clips = await repos.clips.all();
    let total = clips.reduce((s, c) => s + (c.bytes || 0), 0);
    const victims = [];
    for (const c of clips.filter((x) => !x.starred).sort((a, b) => a.start - b.start)) {
      if (total <= cap) break;
      victims.push(c);
      total -= c.bytes || 0;
    }
    for (const c of victims) await removeClip(c);
    return victims.length;
  }

  async function reconcile() {
    const records = await repos.clips.all();
    const files = new Set(await clipStore.list());
    const ids = new Set(records.map((c) => c.id));
    const orphans = [...files].filter((f) => !ids.has(f));
    for (const f of orphans) await clipStore.remove(f);
    const missing = records.filter((c) => !files.has(c.id));
    for (const c of missing) {
      await repos.clips.remove(c.id);
      await unlink(c.eventId);
    }
    return { orphanFiles: orphans.length, missingFiles: missing.length };
  }

  return {
    /** @returns {Promise<{ expired: number, overCap: number, orphanFiles: number,
     *   missingFiles: number, logsTrimmed: number }>} */
    async run() {
      const expired = await repos.clips.expired(clock.now());
      for (const c of expired) await removeClip(c);
      const over = await overCap();
      const fixed = await reconcile();
      let logsTrimmed = 0;
      for (const s of await repos.sessions.list()) logsTrimmed += await repos.logs.trim(s.id);
      const result = { expired: expired.length, overCap: over, ...fixed, logsTrimmed };
      log?.info("retention", JSON.stringify(result));
      return result;
    },
  };
}
