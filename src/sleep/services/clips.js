/**
 * Clip actions for the report (07 "Clip review"): a playable URL, star (starred clips never
 * expire), and delete (file first, then the record, then the event's link).
 */
import { ERROR_CODES } from "../core/errors";

/**
 * @param {{ repos: any, clipStore: any, objectUrl: { create(blob: Blob): string } }} deps
 */
export function createClipActions({ repos, clipStore, objectUrl }) {
  return {
    /** @returns {Promise<string|null>} an object URL, or null when the file is gone */
    async url(clipId) {
      const blob = await clipStore.read(clipId);
      if (!blob) return null;
      const typed = blob.type ? blob : new Blob([blob], { type: "audio/wav" });
      return objectUrl.create(typed);
    },
    star: (clipId, starred = true) => repos.clips.patch(clipId, { starred }),
    async remove(clipId) {
      const rec = await repos.clips.get(clipId);
      await clipStore.remove(clipId);
      await repos.clips.remove(clipId);
      if (!rec) return;
      await repos.events.patch(rec.eventId, { clipId: null }).catch((err) => {
        if (err?.code !== ERROR_CODES.NOT_FOUND) throw err;
      });
    },
  };
}
