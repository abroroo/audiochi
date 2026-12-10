/**
 * The night's text summary (08, "Night report contents"), from templates. Plain facts, no
 * adjectives about health; when quality is poor it says so first.
 */
import { clockText } from "../core/localTime";

const HOUR = 3600000;

const dur = (min) => {
  const m = Math.round(min);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} m` : `${m} min`;
};

/**
 * @param {any} s NightSummary
 * @param {string} tz
 * @returns {string[]} sentences
 */
export function summaryText(s, tz) {
  const out = [];
  if (s.short) return ["Too short to summarise."];
  if (s.quality === "poor") {
    out.push(`Data quality was poor: listened ${dur(s.coveredMinutes)} of ${dur(s.wallMinutes)}.`);
  }
  if (s.firstSnoreAt === null) out.push("No snoring was logged.");
  else {
    const peak = s.snorePeakHour;
    const when =
      peak === null
        ? ""
        : ` and was most frequent between ${clockText(peak, tz)} and ` +
          `${clockText(peak + HOUR, tz)}`;
    out.push(`Snoring started around ${clockText(s.firstSnoreAt, tz)}${when}.`);
  }
  if (s.coughCount) out.push(`${s.coughCount} cough${s.coughCount === 1 ? "" : "s"} logged.`);
  if (s.talkMinutes >= 0.5) out.push(`About ${dur(s.talkMinutes)} of talking.`);
  return out;
}
