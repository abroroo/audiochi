/**
 * Clip and event labels (06 LabelRecord): Me / another person / Not this sound, or "something
 * else" with a name. Another person is verdict "partner" (its stored name since M3) with the
 * person's id in `personId` (D51); a label from before people existed has none. Stored now;
 * the app learns from them in M5 (detect/feedback.js).
 */
import { STORES } from "../schema";
import { retryOnce } from "./retry";
import { keepValid } from "../validate";

const L = STORES.LABELS;
export const VERDICTS = Object.freeze(["me", "partner", "notThis", "other"]);

/** @param {{ recordStore: any, log?: any }} deps */
export function createLabelsRepo({ recordStore, log }) {
  return {
    /** @param {{ eventId: string, sessionId: string, cls: string, verdict: string,
     *   relabel?: string|null, personId?: string|null, at: number }} rec */
    set(rec) {
      if (!VERDICTS.includes(rec.verdict)) throw new Error(`unknown verdict ${rec.verdict}`);
      const relabel = rec.relabel ? String(rec.relabel).trim().slice(0, 40) : null;
      const personId =
        rec.verdict === "partner" && rec.personId ? String(rec.personId).slice(0, 40) : null;
      return retryOnce(() =>
        recordStore.put(L, { embedding64: null, ...rec, relabel: relabel || null, personId }),
      );
    },
    get: (eventId) => recordStore.get(L, eventId),
    remove: (eventId) => retryOnce(() => recordStore.delete(L, eventId)),
    /** Every label of one class (the trends' who-snored share reads the snore labels). */
    byClass: async (cls) =>
      keepValid(L, await recordStore.query(L, { index: "byClass", range: { only: cls } }), log),
    /** Every label with this verdict (the people manager counts and removes a person's). */
    async byVerdict(verdict) {
      const rows = await recordStore.query(L, { index: "byVerdict", range: { only: verdict } });
      return keepValid(L, rows, log);
    },
    /** Labels of these events (missing ones left out). */
    async forEvents(eventIds) {
      const rows = await Promise.all(eventIds.map((id) => recordStore.get(L, id)));
      return keepValid(L, rows.filter(Boolean), log);
    },
  };
}
