/**
 * People manager and label words (D51): relation chips, rows for Settings, and person errors
 * in plain words.
 */
import { RELATIONS } from "../analytics/people";

/** Matches services/people PERSON_NAME_MAX (the inputs' maxLength). */
export const PERSON_INPUT_MAX = 24;

const RELATION_TEXT = Object.freeze({
  partner: "Partner",
  roommate: "Roommate",
  sibling: "Sibling",
  child: "Child",
  parent: "Parent",
  friend: "Friend",
  other: "Other",
});

/** Relation chips, in order; the person may pick none. */
export const RELATION_CHOICES = Object.freeze(
  RELATIONS.map((key) => ({ key, label: RELATION_TEXT[key] })),
);

/** @param {{ id: string, name: string, relation?: string|null }[]} people */
export function peopleRows(people) {
  return people.map((p) => ({
    id: p.id,
    name: p.name,
    relation: p.relation || null,
    // "Partner · Partner" says nothing twice
    relationText:
      p.relation && RELATION_TEXT[p.relation].toLowerCase() !== p.name.toLowerCase()
        ? RELATION_TEXT[p.relation]
        : null,
  }));
}

const PROBLEMS = {
  empty: "Type a name first.",
  long: `Keep it to ${PERSON_INPUT_MAX} characters.`,
  duplicate: "Someone with that name is already on the list.",
  reserved: "That name means you. Pick their name instead.",
  relation: "Pick one of the listed relations, or none.",
  full: "That's the most people the list holds (6).",
};

/** A people action's error as a sentence. */
export function personError(err) {
  if (err?.code === "personInvalid") return PROBLEMS[err.detail] || "That name does not work.";
  return `Could not save: ${err?.message || "unknown error"}`;
}

/** "Remove Sam? Their 12 labels go back to unlabelled." */
export function removeQuestion(name, labels) {
  if (!labels) return `Remove ${name}?`;
  return `Remove ${name}? Their ${labels} label${labels === 1 ? "" : "s"} go back to unlabelled.`;
}
