/**
 * Who snored (07 "Who snored", D31, D51): how a night's snore events split between Me, each
 * other person and not-sure-yet, from the person's own clip labels only. Nothing is learned
 * or guessed here (that is M5). "Not this" and "something else" labels say it was not a
 * snore, so those events leave the split and are only counted.
 */
import { personOf } from "./people";

const minutesOf = (e) => Math.max(0, e.end - e.start) / 60000;
const round1 = (x) => Math.round(x * 10) / 10;

/** @returns {{ count: number, minutes: number }} */
const tally = () => ({ count: 0, minutes: 0 });

/**
 * @param {{ events: any[], labels: any[] }} night records of one night
 * @returns {{ me: { count: number, minutes: number },
 *   people: Record<string, { count: number, minutes: number }>,
 *   others: { count: number, minutes: number }, unsure: { count: number, minutes: number },
 *   notSnore: number, total: number }} people by person id; others = all of them together;
 *   total = snore events still in the split (me + others + unsure)
 */
export function whoSnored({ events, labels }) {
  const labelOf = new Map(labels.map((l) => [l.eventId, l]));
  const out = { me: tally(), people: {}, others: tally(), unsure: tally(), notSnore: 0, total: 0 };
  for (const e of events) {
    if (e.cls !== "snore" || e.suppressed) continue;
    const l = labelOf.get(e.id);
    const v = l?.verdict;
    if (v === "notThis" || v === "other") {
      out.notSnore++;
      continue;
    }
    const pid = personOf(l);
    let buckets = [out.unsure];
    if (v === "me") buckets = [out.me];
    else if (pid) buckets = [(out.people[pid] ||= tally()), out.others];
    for (const b of buckets) {
      b.count++;
      b.minutes += minutesOf(e);
    }
    out.total++;
  }
  for (const b of [out.me, out.others, out.unsure, ...Object.values(out.people)]) {
    b.minutes = round1(b.minutes);
  }
  return out;
}

/**
 * Snore labels of several nights added up (the home scoreboard, the week's champion).
 * @param {{ cls: string, verdict: string, personId?: string|null }[]} labels
 * @returns {{ me: number, people: Record<string, number>, others: number }}
 */
export function snoreScore(labels) {
  const out = { me: 0, people: {}, others: 0 };
  for (const l of labels) {
    if (l.cls !== "snore") continue;
    if (l.verdict === "me") out.me++;
    const pid = personOf(l);
    if (pid) {
      out.people[pid] = (out.people[pid] || 0) + 1;
      out.others++;
    }
  }
  return out;
}
