// Battery Status reader. Chrome on Android has navigator.getBattery; Safari does not, so every
// read can return null and the report simply shows no curve.
import { EVT } from "./constants";

/**
 * @param {{ getBattery: (() => Promise<any>) | null,
 *   onEvent?: (type: string, detail?: object) => void }} deps
 * @returns {{ read(): Promise<{ level: number, charging: boolean } | null>, dispose(): void }}
 */
export function createBatteryReader({ getBattery, onEvent }) {
  /** @type {Promise<any> | null} */
  let manager = null;
  let detach = () => {};

  function load() {
    if (!getBattery) return Promise.resolve(null);
    if (!manager) {
      manager = getBattery()
        .then((b) => {
          const report = () => onEvent?.(EVT.BATTERY, toReading(b));
          b.addEventListener?.("chargingchange", report);
          b.addEventListener?.("levelchange", report);
          detach = () => {
            b.removeEventListener?.("chargingchange", report);
            b.removeEventListener?.("levelchange", report);
          };
          return b;
        })
        .catch(() => null);
    }
    return manager;
  }

  return {
    async read() {
      const b = await load();
      return b ? toReading(b) : null;
    },
    dispose: () => detach(),
  };
}

/** @param {{ level: number, charging: boolean }} b */
function toReading(b) {
  return { level: Math.round(b.level * 1000) / 1000, charging: Boolean(b.charging) };
}
