// Small display formatters for the spike screens. Local time, 24-hour, no dependencies.

const pad = (n) => String(n).padStart(2, "0");

/** @param {number} ms @returns {string} "H:MM:SS" (hours not capped) */
export function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  return `${h}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/** @param {number} ms @returns {string} "7h 05m", "12m", "45s" */
export function formatDuration(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
}

/** @param {number} t epoch ms @returns {string} "23:04" local */
export function formatClock(t) {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** @param {number} t epoch ms @returns {string} "23:04:09" local */
export function formatClockSec(t) {
  return `${formatClock(t)}:${pad(new Date(t).getSeconds())}`;
}

/** @param {number} t epoch ms @returns {string} "Wed 10 Dec, 23:04" local */
export function formatDateTime(t) {
  const d = new Date(t);
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return `${day}, ${formatClock(t)}`;
}
