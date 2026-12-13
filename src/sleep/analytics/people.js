/**
 * People who share the room (D51): who a "partner" label points at. A label stores the
 * person's id; a label from before people existed has none and belongs to the first person,
 * "Partner", which the people service creates for it. Pure: used by analytics, views and
 * the people service alike.
 */

/** The person that labels made before D51 belong to. */
export const LEGACY_PERSON = "p_partner";

/** @returns {string|null} the person id of a label, null when it is not about a person */
export const personOf = (label) =>
  label?.verdict === "partner" ? label.personId || LEGACY_PERSON : null;

/** Relations a person may carry (optional); the order is the order of the chips. */
export const RELATIONS = Object.freeze([
  "partner",
  "roommate",
  "sibling",
  "child",
  "parent",
  "friend",
  "other",
]);

/**
 * A person's display name from the list, with fallbacks for an unknown id.
 * @param {{ id: string, name: string }[]|undefined} people
 */
export function personName(people, id) {
  const p = people?.find((x) => x.id === id);
  if (p) return p.name;
  return id === LEGACY_PERSON ? "Partner" : "Someone else";
}
