/**
 * "Who snored" block on the report and the weekly scoreboard on home (07 "Who snored", D31,
 * D51): friendly counts per person from the person's labels, never a verdict about anyone's
 * health. People come from the people list; a label from before D51 counts for "Partner".
 */
import { personName } from "../analytics/people";
import { snoreScore, whoSnored } from "../analytics/whoSnored";
import { fmtNum } from "./format";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const mins = (m) => (m > 0 ? `${fmtNum(m, m < 10 ? 1 : 0)} min` : "");

/**
 * You first, then everyone with at least one label, most first (name order on a tie).
 * @param {number} me
 * @param {Record<string, number>} counts by person id
 * @param {{ id: string, name: string }[]} [people]
 * @returns {{ key: string, name: string, count: number }[]}
 */
export function standings(me, counts, people) {
  const others = Object.entries(counts)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => ({ key: id, name: personName(people, id), count: n }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return [{ key: "me", name: "You", count: me }, ...others];
}

/**
 * @returns {null | { tie: true } | { tie: false, key: string, name: string, count: number }}
 *   null when nobody has a label yet
 */
export function leaderOf(rows) {
  const max = Math.max(0, ...rows.map((r) => r.count));
  if (max === 0) return null;
  const top = rows.filter((r) => r.count === max);
  return top.length > 1 ? { tie: true } : { tie: false, ...top[0] };
}

/** "You 16 · Sam 11 · Jo 2" */
const scoreLine = (rows) => rows.map((r) => `${r.name} ${r.count}`).join(" · ");

function leadOf(rows) {
  const top = leaderOf(rows);
  if (!top) return null;
  if (top.tie) return "Dead heat so far";
  return top.key === "me" ? "Mostly you, so far" : `Mostly ${top.name}, so far`;
}

function hintOf(s, empty) {
  if (empty) return `${plural(s.total, "snore")} tonight. Label a few clips to find out who.`;
  if (s.unsure.count > 0) return "Label more snore clips to sharpen this.";
  return "Every snore labelled. Nice detective work.";
}

/**
 * @param {{ events: any[], labels: any[], people?: any[] }} night engine.reports.night()
 * @returns {null | { empty: boolean, parts: { key: string, label: string, tone: string,
 *   count: number, minutes: string }[], line: string, lead: string|null, hint: string|null }}
 *   null when the night has no snores at all
 */
export function whoView(night) {
  const s = whoSnored(night);
  if (s.total === 0) return null;
  const rows = standings(s.me.count, peopleCounts(s.people), night.people);
  const parts = rows.map((r) => {
    const t = r.key === "me" ? s.me : s.people[r.key];
    return {
      key: r.key,
      label: r.name,
      tone: r.key === "me" ? "me" : "person",
      count: r.count,
      minutes: mins(t.minutes),
    };
  });
  parts.push({
    key: "unsure",
    label: "not sure yet",
    tone: "unsure",
    count: s.unsure.count,
    minutes: mins(s.unsure.minutes),
  });
  const empty = s.me.count + s.others.count === 0;
  return {
    empty,
    parts,
    line: `${scoreLine(rows)} · ${s.unsure.count} not sure yet`,
    lead: leadOf(rows),
    hint: hintOf(s, empty),
  };
}

/**
 * @param {{ cls: string, verdict: string, personId?: string|null }[]} labels snore labels of
 *   the last nights
 * @param {{ id: string, name: string }[]} [people]
 * @returns {null | { text: string, quip: string }} null when nobody has a label yet
 */
export function scoreboardView(labels, people) {
  const score = snoreScore(labels);
  const rows = standings(score.me, score.people, people);
  const top = leaderOf(rows);
  if (!top) return null;
  const quip = top.tie ? "Dead heat" : top.key === "me" ? "You lead" : `${top.name} leads`;
  return { text: `This week: ${scoreLine(rows)}`, quip };
}

/**
 * Who-snored slide fields (D51): the leader among You and the people, and the top two scores.
 * @param {number} me
 * @param {Record<string, number>} counts snore labels by person id
 * @param {{ id: string, name: string }[]} [people]
 */
export function whoFields(me, counts, people, eyebrow = "Who snored?") {
  const rows = standings(me, counts, people);
  const top = leaderOf(rows);
  if (!top) {
    return {
      id: "who",
      eyebrow,
      big: "Case open",
      lines: ["Label a few clips Me or with a name", "and the verdict shows up here."],
    };
  }
  const [a, b] = [...rows].sort((x, y) => y.count - x.count);
  const score = `${a.count}–${b?.count ?? 0}`;
  const big = top.tie ? "It's a tie" : top.key === "me" ? "You win" : `${top.name} wins`;
  return { id: "who", eyebrow, big, unit: score, lines: ["From the clips you labelled"] };
}

/** Snore counts by person id from whoSnored().people. */
export const peopleCounts = (people) =>
  Object.fromEntries(Object.entries(people).map(([id, t]) => [id, t.count]));
