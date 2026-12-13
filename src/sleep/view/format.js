/**
 * Display formatting for the sleep screens (08 honesty rule 5: min/h to 0.1, % whole).
 * Missing values show as an em dash, never as 0.
 */
import { clockText } from "../core/localTime";

export const DASH = "—";
const ok = (x) => typeof x === "number" && Number.isFinite(x);

/** 27_000_000 → "7 h 30 m"; under an hour → "45 m". */
export function fmtDuration(ms) {
  if (!ok(ms)) return DASH;
  const m = Math.max(0, Math.round(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} m` : `${m} m`;
}

/**
 * An exact span for snoring and talking time: "45 s", "12 m 30 s", "1 h 12 m". Seconds are
 * dropped from an hour up; "0 s" for nothing at all.
 */
export function fmtSpan(ms) {
  if (!ok(ms)) return DASH;
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  if (s < 3600) {
    const m = Math.floor(s / 60);
    return s % 60 ? `${m} m ${s % 60} s` : `${m} m`;
  }
  const m = Math.round(s / 60);
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} m`;
}

/** Elapsed time for the night screen: "6:05:09". */
export function fmtElapsed(ms) {
  const s = Math.max(0, Math.floor((ok(ms) ? ms : 0) / 1000));
  const pad = (n) => String(n).padStart(2, "0");
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

/** "03:12" in the night's zone. */
export const fmtClock = (ms, tz) => (ok(ms) ? clockText(ms, tz || "UTC") : DASH);

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "2026-12-10" → "Thu 10 Dec". */
export function fmtNight(nightOf) {
  const [y, m, d] = String(nightOf).split("-").map(Number);
  if (!y || !m || !d) return String(nightOf);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS[day]} ${d} ${MONTHS[m - 1]}`;
}

/** @returns {string} the number with `digits` decimals, or a dash */
export const fmtNum = (x, digits = 1) => (ok(x) ? x.toFixed(digits) : DASH);

/** Whole percent: 91.6 → "92 %". */
export const fmtPct = (x) => (ok(x) ? `${Math.round(x)} %` : DASH);

/** Megabytes: 0.04 → "0.04 MB", 12.34 → "12.3 MB", 2100 → "2.1 GB". */
export function fmtMb(x) {
  if (!ok(x)) return DASH;
  if (x >= 1000) return `${(x / 1024).toFixed(1)} GB`;
  return `${x < 1 ? x.toFixed(2) : x.toFixed(1)} MB`;
}

/** Valid "YYYY-MM-DD" night id, else null (the report page reads it from the URL). */
export function parseNightId(id) {
  return typeof id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(id) ? id : null;
}
