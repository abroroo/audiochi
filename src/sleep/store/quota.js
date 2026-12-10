/**
 * Storage space and persistence for the pre-night checks (06, "Quota and persistence"): asks
 * for persistent storage once (the answer is kept in settings), then compares free space with
 * store.minFreeMb (warn) and store.noClipsBelowMb (no clips tonight).
 */

const MB = 1024 * 1024;
const round1 = (x) => Math.round(x * 10) / 10;

/**
 * @param {{ persistence: any, settings: any, config: any, log?: any }} deps
 */
export function createQuota({ persistence, settings, config, log }) {
  return {
    /** Ask once for persistent storage. @returns {Promise<boolean|null>} granted (null: unknown) */
    async ensurePersisted() {
      let persisted = await persistence.persisted();
      if (persisted === false && !(await settings.get("storage.persistAsked"))) {
        persisted = await persistence.persist();
        await settings.set("storage.persistAsked", true);
        log?.info("store", `persistent storage ${persisted ? "granted" : "refused"}`);
      }
      await settings.set("storage.persisted", persisted);
      return persisted;
    },
    /**
     * @returns {Promise<{ known: boolean, usageMb: number|null, quotaMb: number|null,
     *   freeMb: number|null, level: "ok"|"low"|"noClips" }>}
     */
    async check() {
      const est = await persistence.estimate();
      if (!est) return { known: false, usageMb: null, quotaMb: null, freeMb: null, level: "ok" };
      const freeMb = Math.max(0, est.quota - est.usage) / MB;
      const { minFreeMb, noClipsBelowMb } = config.store;
      const level = freeMb < noClipsBelowMb ? "noClips" : freeMb < minFreeMb ? "low" : "ok";
      return {
        known: true,
        usageMb: round1(est.usage / MB),
        quotaMb: round1(est.quota / MB),
        freeMb: round1(freeMb),
        level,
      };
    },
  };
}
