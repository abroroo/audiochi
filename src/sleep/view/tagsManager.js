/**
 * Tags manager model (07 "Settings"): the person's tags split into in-use and archived, sorted
 * by name, and tag errors in plain words. Archived tags stay on old nights and in trends.
 */

/** Matches services/tagActions TAG_NAME_MAX (the input's maxLength). */
export const TAG_INPUT_MAX = 24;

/** @param {{ id: string, name: string, archived?: boolean, kind?: string }[]} tags */
export function tagRows(tags) {
  const byName = (a, b) => a.name.localeCompare(b.name);
  const row = (t) => ({ id: t.id, name: t.name, kind: t.kind === "remedy" ? "remedy" : "" });
  return {
    active: tags
      .filter((t) => !t.archived)
      .sort(byName)
      .map(row),
    archived: tags
      .filter((t) => t.archived)
      .sort(byName)
      .map(row),
  };
}

const PROBLEMS = {
  empty: "Type a name first.",
  long: `Keep it to ${TAG_INPUT_MAX} characters.`,
  duplicate: "A tag with that name already exists (check archived tags too).",
};

/** A tag action's error as a sentence. */
export function tagError(err) {
  if (err?.code === "tagInvalid") return PROBLEMS[err.detail] || "That name does not work.";
  return `Could not save the tag: ${err?.message || "unknown error"}`;
}
