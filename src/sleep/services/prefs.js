/**
 * The person's own settings (07 "Settings"): clip retention days and keep talk clips, plus
 * onboarding progress. Values left unset fall back to config. Kept in memory after load()
 * so the clip recorder can read them synchronously when a night arms.
 */

const DAY = 86400e3;
export const PREF_KEYS = Object.freeze({
  keepTalk: "prefs.keepTalk",
  clipDays: "prefs.clipDays",
  onboarded: "onboarding.done",
  partner: "onboarding.partner",
});

/** @returns {string|null} why a clip-days value is not allowed */
export function checkClipDays(n) {
  return Number.isInteger(n) && n >= 1 && n <= 365 ? null : "whole days from 1 to 365";
}

/** @param {{ repos: any, config: any }} deps */
export function createPrefs({ repos, config }) {
  let cache = {
    keepTalk: config.clips.keepTalk,
    clipDays: config.retention.clipDays,
    onboarded: false,
    partner: null,
  };
  const read = async (k, fallback) => (await repos.settings.get(PREF_KEYS[k])) ?? fallback;

  return {
    async load() {
      const keys = Object.keys(cache);
      const values = await Promise.all(keys.map((k) => read(k, cache[k])));
      cache = Object.fromEntries(keys.map((k, i) => [k, values[i]]));
      return { ...cache };
    },
    current: () => ({ ...cache }),
    /**
     * Onboarding is only for a truly empty first run (D34): anyone with a recorded session is
     * marked onboarded, so a lost flag (new install, import, cleared setting) never traps them.
     */
    async adoptReturning() {
      if (cache.onboarded) return { ...cache };
      const any = await repos.sessions.list({ limit: 1 });
      return any.length ? this.set("onboarded", true) : { ...cache };
    },
    /** Config overrides for tonight's clip recorder. */
    nightOverrides: () => ({
      clips: { keepTalk: !!cache.keepTalk },
      retention: { clipDays: cache.clipDays },
    }),
    async set(key, value) {
      if (!(key in PREF_KEYS)) throw new Error(`unknown pref ${key}`);
      if (key === "clipDays") {
        const why = checkClipDays(value);
        if (why) throw new Error(why);
      }
      await repos.settings.set(PREF_KEYS[key], value);
      cache = { ...cache, [key]: value };
      if (key === "clipDays") await reExpire(value);
      return { ...cache };
    },
  };

  /** A new retention applies to clips already kept, not only to new ones. */
  async function reExpire(days) {
    for (const c of await repos.clips.all()) {
      await repos.clips.patch(c.id, { expiresAt: Math.round(c.start + days * DAY) });
    }
  }
}
