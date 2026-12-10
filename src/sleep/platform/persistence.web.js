/**
 * StorageManager wrapper (06, "Quota and persistence"): persist(), persisted(), estimate() and
 * the OPFS root, each returning null where the browser lacks it, so callers never feature-test.
 */

/**
 * @param {{ nav: any }} deps  nav = navigator
 * @returns {{ storage: any, persisted(): Promise<boolean|null>, persist(): Promise<boolean|null>,
 *   estimate(): Promise<{ usage: number, quota: number }|null> }}
 */
export function createWebPersistence({ nav }) {
  const s = nav?.storage ?? null;
  const call = async (name) => (typeof s?.[name] === "function" ? s[name]() : null);
  return {
    storage: s,
    persisted: () => call("persisted"),
    persist: () => call("persist"),
    async estimate() {
      const est = await call("estimate");
      if (!est || !Number.isFinite(est.quota)) return null;
      return { usage: est.usage || 0, quota: est.quota };
    },
  };
}
