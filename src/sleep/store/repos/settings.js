/** Key-value settings (06 "settings"), e.g. whether storage.persist() was granted. */
import { STORES } from "../schema";
import { retryOnce } from "./retry";

/** @param {{ recordStore: any }} deps */
export function createSettingsRepo({ recordStore }) {
  return {
    /** @returns {Promise<any>} the value, or undefined */
    get: async (key) => (await recordStore.get(STORES.SETTINGS, key))?.value,
    set: (key, value) => retryOnce(() => recordStore.put(STORES.SETTINGS, { key, value })),
  };
}
