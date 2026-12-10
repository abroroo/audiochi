/**
 * Turns platform and bus notifications into supervisor signals: page lifecycle, wake-lock
 * loss, power changes and storage errors (quota errors mean "storage full").
 */
import { EVENTS } from "../core/events";
import { SIGNALS as S } from "./names";

/**
 * @param {{ platform: any, bus: any, signal: (type: string, payload?: object) => void }} deps
 * @returns {() => void} unsubscribe all
 */
export function subscribeSignals({ platform, bus, signal }) {
  const offs = [
    platform.lifecycle.on((type) => signal(type)),
    platform.keepAwake.onLost(() => signal(S.WAKE_LOST)),
    platform.power.onChange(async () => {
      const [charging, level] = await Promise.all([
        platform.power.charging(),
        platform.power.level(),
      ]);
      signal(S.POWER_CHANGED, { charging, level });
    }),
    bus.on(EVENTS.STORE_ERROR, (e) =>
      signal(e.error === "QuotaExceededError" ? S.STORAGE_FULL : S.STORAGE_ERROR),
    ),
    bus.on(EVENTS.STORE_OK, () => signal(S.STORAGE_OK)),
  ];
  return () => offs.forEach((off) => off());
}
