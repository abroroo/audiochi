/**
 * Local wall-clock helpers. Records hold UTC epoch ms; anything shown to a person (night
 * dates, hour rows, "03:12") is derived here from the session's IANA zone, so DST and travel
 * are handled in one place (06, "Rules"; 09, "Time").
 */

const HOUR = 3600000;

/**
 * Local calendar parts of an instant in a time zone.
 * @param {number} ms epoch ms
 * @param {string} timeZone IANA zone
 * @returns {{ y: number, m: number, d: number, h: number, min: number, weekday: number }}
 */
export function localParts(ms, timeZone) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const weekday = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)).getUTCDay();
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, weekday };
}

/** Offset of the zone from UTC at an instant, in minutes (e.g. +60 for CET). */
export function tzOffsetMin(ms, timeZone) {
  const { y, m, d, h, min } = localParts(ms, timeZone);
  return Math.round((Date.UTC(y, m - 1, d, h, min) - Math.floor(ms / 60000) * 60000) / 60000);
}

/** Epoch ms where the local hour containing `ms` begins (works for half-hour zones). */
export function localHourStart(ms, timeZone) {
  const local = ms + tzOffsetMin(ms, timeZone) * 60000;
  return ms - (((local % HOUR) + HOUR) % HOUR);
}

const pad = (n) => String(n).padStart(2, "0");

/** "03:12" in the zone. */
export function clockText(ms, timeZone) {
  const { h, min } = localParts(ms, timeZone);
  return `${pad(h)}:${pad(min)}`;
}
