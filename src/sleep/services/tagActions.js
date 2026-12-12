/**
 * The tags manager (07 "Settings"): add, rename, archive and restore night tags. Names are
 * trimmed, at most 24 characters and unique ignoring case; archived tags stay on old nights.
 */
import { ERROR_CODES, SleepError } from "../core/errors";

export const TAG_NAME_MAX = 24;

/** Collapse spaces and trim. */
export const cleanTagName = (name) =>
  String(name ?? "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * @returns {"empty"|"long"|"duplicate"|null} what is wrong with the name, if anything
 * @param {string} name
 * @param {{ id: string, name: string }[]} tags existing tags
 * @param {string} [exceptId] the tag being renamed
 */
export function tagNameProblem(name, tags, exceptId) {
  const n = cleanTagName(name);
  if (!n) return "empty";
  if (n.length > TAG_NAME_MAX) return "long";
  const same = tags.find((t) => t.id !== exceptId && t.name.toLowerCase() === n.toLowerCase());
  return same ? "duplicate" : null;
}

/** @param {{ repos: any, clock: { now(): number }, random?: () => number }} deps */
export function createTagActions({ repos, clock, random = Math.random }) {
  const tags = repos.tags;
  async function check(name, exceptId) {
    const all = await tags.list();
    const problem = tagNameProblem(name, all, exceptId);
    if (problem) throw new SleepError(ERROR_CODES.TAG_INVALID, problem, { detail: problem });
    return all;
  }
  return {
    list: () => tags.list(),
    put: (tag) => tags.put(tag),
    archive: (id, archived = true) => tags.archive(id, archived),
    /** @returns {Promise<object>} the new tag */
    async add(name) {
      await check(name);
      const suffix = Math.floor(random() * 36 ** 3).toString(36);
      const tag = {
        id: `tag_u${clock.now().toString(36)}${suffix}`,
        name: cleanTagName(name),
        kind: "factor",
        archived: false,
      };
      await tags.put(tag);
      return tag;
    },
    async rename(id, name) {
      const all = await check(name, id);
      const tag = all.find((t) => t.id === id);
      if (!tag) throw new SleepError(ERROR_CODES.NOT_FOUND, `no tag ${id}`);
      await tags.put({ ...tag, name: cleanTagName(name) });
    },
  };
}
