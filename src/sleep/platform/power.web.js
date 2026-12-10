/**
 * Battery Status API where it exists (Chromium); null everywhere else, so callers must treat
 * "unknown" as unknown, not as "not charging".
 */

/**
 * @param {{ nav: any }} deps
 * @returns {{ charging(): Promise<boolean|null>, level(): Promise<number|null>,
 *   onChange(fn: () => void): () => void }}
 */
export function createWebPower({ nav }) {
  let battery = null;
  const get = () => {
    if (!battery)
      battery = nav.getBattery ? nav.getBattery().catch(() => null) : Promise.resolve(null);
    return battery;
  };

  return {
    charging: async () => (await get())?.charging ?? null,
    level: async () => (await get())?.level ?? null,
    onChange(fn) {
      let off = () => {};
      let cancelled = false;
      get().then((b) => {
        if (!b || cancelled) return;
        b.addEventListener("chargingchange", fn);
        b.addEventListener("levelchange", fn);
        off = () => {
          b.removeEventListener("chargingchange", fn);
          b.removeEventListener("levelchange", fn);
        };
      });
      return () => {
        cancelled = true;
        off();
      };
    },
  };
}
