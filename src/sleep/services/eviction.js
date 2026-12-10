/**
 * "Your history was cleared by the browser" (09 "Storage evicted"). A small marker outside
 * IndexedDB remembers that this device had nights; if the database comes back with no install
 * record while the marker says there was data, the browser evicted it. Best effort: when the
 * browser clears the marker too, nothing can be detected.
 */

/**
 * @param {{ marker: { hadData?: boolean }|null, installedAt: number|undefined }} input
 * @returns {boolean}
 */
export function wasEvicted({ marker, installedAt }) {
  return !!marker?.hadData && !installedAt;
}

export const NOTICE_KEY = "notice.historyCleared";
const INSTALLED_KEY = "install.firstRunAt";

/**
 * @param {{ repos: any, marker: { read(): any, write(v: any): void }, clock: any }} deps
 */
export function createEvictionCheck({ repos, marker, clock }) {
  return {
    /** Run at launch. @returns {Promise<boolean>} whether to show the notice */
    async check() {
      const installedAt = await repos.settings.get(INSTALLED_KEY);
      if (wasEvicted({ marker: marker.read(), installedAt })) {
        await repos.settings.set(NOTICE_KEY, true);
      }
      if (!installedAt) await repos.settings.set(INSTALLED_KEY, clock.now());
      const [latest] = await repos.sessions.list({ limit: 1 });
      marker.write({ hadData: !!latest });
      return !!(await repos.settings.get(NOTICE_KEY));
    },
    dismiss: () => repos.settings.set(NOTICE_KEY, false),
    /** After "delete all data": no data any more, so no false notice next time. */
    reset: () => marker.write({ hadData: false }),
  };
}
