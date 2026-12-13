/** @jest-environment node */
import { seededRepos } from "../__fixtures__/night";
import { createPeople, personProblem } from "./people";
import { personError } from "../view/people";

const clock = { now: () => 1e12 };
const label = (repos, n, verdict, personId = null) =>
  repos.labels.set({
    eventId: `evt_ses_a_${n}`,
    sessionId: "ses_a",
    cls: "snore",
    verdict,
    personId,
    at: 1,
  });

describe("people in the room (D51)", () => {
  it("adds, edits and lists people; names are checked", async () => {
    const { repos } = await seededRepos();
    let roll = 0;
    const people = createPeople({ repos, clock, random: () => (roll += 0.1) % 1 });
    expect(await people.list()).toEqual([]);
    const sam = await people.add({ name: "  Sam  ", relation: "roommate" });
    expect(sam).toMatchObject({ name: "Sam", relation: "roommate" });
    await people.add({ name: "Jo" });
    await people.update(sam.id, { name: "Samuel", relation: null });
    expect((await people.list()).map((p) => [p.name, p.relation])).toEqual([
      ["Samuel", null],
      ["Jo", null],
    ]);
    const err = await people.add({ name: "jo" }).catch((e) => e);
    expect(personError(err)).toBe("Someone with that name is already on the list.");
    expect(personProblem({ name: "You" }, [])).toBe("reserved");
    expect(personProblem({ name: "" }, [])).toBe("empty");
    expect(personProblem({ name: "x".repeat(25) }, [])).toBe("long");
    expect(personProblem({ name: "Kim", relation: "boss" }, [])).toBe("relation");
    for (const n of ["A", "B", "C", "D"]) await people.add({ name: n });
    expect(personError(await people.add({ name: "E" }).catch((e) => e))).toMatch(/most people/);
  });

  it("labels from before people existed belong to a new 'Partner'", async () => {
    const { repos } = await seededRepos();
    await label(repos, "s0", "partner");
    const people = createPeople({ repos, clock });
    const list = await people.list();
    expect(list).toEqual([{ id: "p_partner", name: "Partner", relation: "partner" }]);
    expect(await people.list()).toEqual(list); // created once
    expect(await people.labelCount("p_partner")).toBe(1);
  });

  it("removing someone sends their labels back to unlabelled, nobody else's", async () => {
    const { repos } = await seededRepos();
    const people = createPeople({ repos, clock });
    const sam = await people.add({ name: "Sam" });
    await label(repos, "s0", "partner", sam.id);
    await label(repos, "s1", "partner", sam.id);
    await label(repos, "s2", "me");
    expect(await people.labelCount(sam.id)).toBe(2);
    await people.remove(sam.id);
    expect(await people.list()).toEqual([]);
    expect(await repos.labels.get("evt_ses_a_s0")).toBeFalsy();
    expect(await repos.labels.get("evt_ses_a_s2")).toMatchObject({ verdict: "me" });
  });

  it("a person id is only stored on a person label", async () => {
    const { repos } = await seededRepos();
    await label(repos, "s0", "me", "p_sam");
    await label(repos, "s1", "partner", "p_sam");
    expect((await repos.labels.get("evt_ses_a_s0")).personId).toBeNull();
    expect((await repos.labels.get("evt_ses_a_s1")).personId).toBe("p_sam");
  });
});
