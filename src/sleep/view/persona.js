/**
 * A playful "sleep persona" for the wrapped story (07 "Wrapped", D36): a name and one line
 * from when and how the snoring happened. Never mean, never about health; the same rules work
 * for one night or a week of nights.
 */
import { localParts } from "../core/localTime";

export const PERSONAS = Object.freeze({
  silent: { name: "The Silent Type", line: "Barely a peep. Very mysterious." },
  early: { name: "The Early Rumbler", line: "Got the show going before 2 am." },
  dawn: { name: "The Dawn Chorus", line: "Saved the best for the early hours." },
  steady: { name: "The Steady Engine", line: "Regular as clockwork, all night long." },
  popup: { name: "The Pop-Up Act", line: "Short sets, scattered through the night." },
  free: { name: "The Freestyler", line: "No two hours alike." },
});

const secOf = (e) => Math.max(0, e.end - e.start) / 1000;

/**
 * @param {{ events: any[], episodes?: any[], tz: string }} input snore events of one night
 *   or of a whole week (the zone of the night, for "before 2 am")
 * @returns {{ key: string, name: string, line: string }}
 */
export function persona({ events, episodes = [], tz }) {
  const snore = events.filter((e) => e.cls === "snore" && !e.suppressed);
  const total = snore.reduce((t, e) => t + secOf(e), 0);
  const pick = (key) => ({ key, ...PERSONAS[key] });
  if (total < 120) return pick("silent");
  const share = (test) =>
    snore.filter((e) => test(localParts(e.start, tz).h)).reduce((t, e) => t + secOf(e), 0) /
    total;
  if (share((h) => h >= 12 || h < 2) >= 0.6) return pick("early");
  if (share((h) => h >= 5 && h < 12) >= 0.5) return pick("dawn");
  const regular = episodes.filter((p) => p.regular);
  const inEpisodes = snore.filter((e) => e.episodeId).length / snore.length;
  if (regular.length >= 2 && regular.length / episodes.length >= 0.6 && inEpisodes >= 0.6) {
    return pick("steady");
  }
  if (snore.length >= 10 && inEpisodes < 0.4) return pick("popup");
  return pick("free");
}
