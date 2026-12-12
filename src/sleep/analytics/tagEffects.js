/**
 * Tag effects (08 "Tag effects"): for each tag, nights with it against nights without it, in
 * the range, low-coverage and short nights left out. Both sides need `minPerArm` nights or
 * the tag is gated ("needs more nights"). The effect is a difference of medians with a seeded
 * bootstrap 95 % interval; "clear" only when the interval does not cross zero.
 */
import { bootstrapDiff } from "./bootstrap";
import { leftOut, metricValue } from "./trends";
import { seededRandom, seedOf } from "./stats";

/**
 * @param {any[]} nights { nightOf, summary, tags: string[], who? }
 * @param {{ id: string, name: string, archived?: boolean }[]} tags
 * @param {{ metric: string, minPerArm: number, iters: number, maxTags?: number }} o
 * @returns {{ tagId: string, name: string, archived: boolean, nWith: number,
 *   nWithout: number, gated: boolean, effect: number|null, lo: number|null,
 *   hi: number|null, clear: boolean }[]} most-used tags first
 */
export function tagEffects(nights, tags, { metric, minPerArm, iters, maxTags = 10 }) {
  const usable = nights
    .filter((n) => !leftOut(n))
    .map((n) => ({ tags: n.tags || [], value: metricValue(n, metric) }))
    .filter((n) => n.value !== null);
  const rows = tags.map((t) => {
    const withT = usable.filter((n) => n.tags.includes(t.id)).map((n) => n.value);
    const without = usable.filter((n) => !n.tags.includes(t.id)).map((n) => n.value);
    const gated = withT.length < minPerArm || without.length < minPerArm;
    const rng = seededRandom(seedOf(`${t.id}:${metric}`));
    const ci = gated
      ? { effect: null, lo: null, hi: null }
      : bootstrapDiff(withT, without, { iters, rng });
    return {
      tagId: t.id,
      name: t.name,
      archived: !!t.archived,
      nWith: withT.length,
      nWithout: without.length,
      gated,
      ...ci,
      clear: !gated && (ci.lo > 0 || ci.hi < 0),
    };
  });
  return rows
    .filter((r) => r.nWith > 0)
    .sort((a, b) => b.nWith - a.nWith || (a.name < b.name ? -1 : 1))
    .slice(0, maxTags);
}
