/**
 * Builds the SessionRecord (06) written at arming, including which night it belongs to:
 * the local date of the evening the night began (before session.nightCutHour → previous day).
 */
import { ID_PREFIXES } from "../core/ids";

/**
 * Local calendar parts of an instant in a time zone.
 * @returns {{ y: number, m: number, d: number, h: number }}
 */
export function localParts(ms, timeZone) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour };
}

/**
 * @param {number} startMs session start (epoch ms)
 * @param {string} timeZone IANA zone
 * @param {number} cutHour starts before this local hour belong to the previous night
 * @returns {string} "YYYY-MM-DD"
 */
export function nightOf(startMs, timeZone, cutHour) {
  const { y, m, d, h } = localParts(startMs, timeZone);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (h < cutHour) date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/** Offset of the zone from UTC at an instant, in minutes (e.g. +60 for CET). */
export function tzOffsetMin(ms, timeZone) {
  const { y, m, d, h } = localParts(ms, timeZone);
  const minutes = new Date(ms).getUTCMinutes();
  return Math.round((Date.UTC(y, m - 1, d, h, minutes) - Math.floor(ms / 60000) * 60000) / 60000);
}

/**
 * @param {{ ids: any, now: number, config: any, info: { ua: string, standalone: boolean,
 *   timeZone: string }, options?: { tags?: string[] }, modelVersion?: string }} input
 */
export function makeSessionRecord({ ids, now, config, info, options = {}, modelVersion = "" }) {
  return {
    id: ids.next(ID_PREFIXES.session),
    status: "arming",
    start: now,
    end: null,
    tz: info.timeZone,
    tzOffsetMin: tzOffsetMin(now, info.timeZone),
    nightOf: nightOf(now, info.timeZone, config.session.nightCutHour),
    endReason: null,
    lastHeartbeatAt: now,
    configVersion: config.version,
    configHash: config.hash,
    modelVersion,
    deviceRate: null,
    platform: { ua: info.ua, standalone: info.standalone },
    tags: options.tags || [],
    notes: "",
    summary: null,
    flags: {},
  };
}
