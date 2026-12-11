/**
 * Who snored (07 "Who snored", D31): how a night's snore events split between Me, Partner and
 * not-sure-yet, from the person's own clip labels only. Nothing is learned or guessed here
 * (that is M5). "Not this" and "something else" labels say it was not a snore, so those events
 * leave the split and are only counted.
 */

const minutesOf = (e) => Math.max(0, e.end - e.start) / 60000;
const round1 = (x) => Math.round(x * 10) / 10;

/** @returns {{ count: number, minutes: number }} */
const tally = () => ({ count: 0, minutes: 0 });

/**
 * @param {{ events: any[], labels: any[] }} night records of one night
 * @returns {{ me: { count: number, minutes: number }, partner: { count: number,
 *   minutes: number }, unsure: { count: number, minutes: number }, notSnore: number,
 *   total: number }} total = snore events still in the split (me + partner + unsure)
 */
export function whoSnored({ events, labels }) {
  const verdicts = new Map(labels.map((l) => [l.eventId, l.verdict]));
  const out = { me: tally(), partner: tally(), unsure: tally(), notSnore: 0, total: 0 };
  for (const e of events) {
    if (e.cls !== "snore" || e.suppressed) continue;
    const v = verdicts.get(e.id);
    if (v === "notThis" || v === "other") {
      out.notSnore++;
      continue;
    }
    const bucket = v === "me" ? out.me : v === "partner" ? out.partner : out.unsure;
    bucket.count++;
    bucket.minutes += minutesOf(e);
    out.total++;
  }
  for (const k of ["me", "partner", "unsure"]) out[k].minutes = round1(out[k].minutes);
  return out;
}

/**
 * Snore labels of several nights added up (the home scoreboard).
 * @param {{ cls: string, verdict: string }[]} labels
 * @returns {{ me: number, partner: number }}
 */
export function snoreScore(labels) {
  const snore = labels.filter((l) => l.cls === "snore");
  return {
    me: snore.filter((l) => l.verdict === "me").length,
    partner: snore.filter((l) => l.verdict === "partner").length,
  };
}
