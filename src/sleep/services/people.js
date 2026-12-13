/**
 * People in the room (D51): the person's own list of who else sleeps there, each with a name
 * and an optional relation (partner, roommate, sibling…). Clip labels point at them by id.
 * Kept as one settings value, so it travels with the JSON export. Labels made before people
 * existed belong to "Partner", created on first read when such labels exist.
 */
import { LEGACY_PERSON, RELATIONS, personOf } from "../analytics/people";
import { ERROR_CODES, SleepError } from "../core/errors";

export const PEOPLE_KEY = "people.list";
export const PERSON_NAME_MAX = 24;
export const PEOPLE_MAX = 6;
const RESERVED = ["me", "you"];

/** Collapse spaces and trim. */
export const cleanName = (name) =>
  String(name ?? "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * @returns {"empty"|"long"|"duplicate"|"reserved"|"relation"|null} what is wrong, if anything
 * @param {{ name: string, relation?: string|null }} input
 * @param {{ id: string, name: string }[]} people the current list
 * @param {string} [exceptId] the person being edited
 */
export function personProblem({ name, relation = null }, people, exceptId) {
  const n = cleanName(name);
  if (!n) return "empty";
  if (n.length > PERSON_NAME_MAX) return "long";
  if (RESERVED.includes(n.toLowerCase())) return "reserved";
  if (relation !== null && !RELATIONS.includes(relation)) return "relation";
  const same = people.find((p) => p.id !== exceptId && p.name.toLowerCase() === n.toLowerCase());
  return same ? "duplicate" : null;
}

const invalid = (detail) => new SleepError(ERROR_CODES.PERSON_INVALID, detail, { detail });

/** @param {{ repos: any, clock: { now(): number }, random?: () => number }} deps */
export function createPeople({ repos, clock, random = Math.random }) {
  const read = async () => {
    const v = await repos.settings.get(PEOPLE_KEY);
    return Array.isArray(v) ? v.filter((p) => p && typeof p.id === "string") : [];
  };
  const write = (list) => repos.settings.set(PEOPLE_KEY, list);
  /** A person's labels, old ones without an id included for "Partner". */
  const labelsOf = async (id) =>
    (await repos.labels.byVerdict("partner")).filter((l) => personOf(l) === id);

  return {
    /**
     * Everyone in the list, in the order they were added. Creates "Partner" the first time
     * labels from before D51 are found.
     * @returns {Promise<{ id: string, name: string, relation: string|null }[]>}
     */
    async list() {
      const people = await read();
      if (people.some((p) => p.id === LEGACY_PERSON)) return people;
      const old = (await repos.labels.byVerdict("partner")).some((l) => !l.personId);
      if (!old) return people;
      const next = [{ id: LEGACY_PERSON, name: "Partner", relation: "partner" }, ...people];
      await write(next);
      return next;
    },
    /** @returns {Promise<object>} the new person */
    async add({ name, relation = null }) {
      const people = await this.list();
      if (people.length >= PEOPLE_MAX) throw invalid("full");
      const problem = personProblem({ name, relation }, people);
      if (problem) throw invalid(problem);
      const suffix = Math.floor(random() * 36 ** 3).toString(36);
      let id = `p_${clock.now().toString(36)}${suffix}`;
      while (people.some((p) => p.id === id)) id += "x"; // same millisecond and roll
      const person = { id, name: cleanName(name), relation };
      await write([...people, person]);
      return person;
    },
    /** Rename and/or change the relation. */
    async update(id, { name, relation = null }) {
      const people = await this.list();
      const i = people.findIndex((p) => p.id === id);
      if (i < 0) throw new SleepError(ERROR_CODES.NOT_FOUND, `no person ${id}`);
      const problem = personProblem({ name, relation }, people, id);
      if (problem) throw invalid(problem);
      const next = people.slice();
      next[i] = { ...people[i], name: cleanName(name), relation };
      await write(next);
      return next[i];
    },
    /** How many clip labels point at this person (shown before removing them). */
    labelCount: async (id) => (await labelsOf(id)).length,
    /** Remove the person; their labels go back to unlabelled. */
    async remove(id) {
      for (const l of await labelsOf(id)) await repos.labels.remove(l.eventId);
      await write((await read()).filter((p) => p.id !== id));
    },
  };
}
