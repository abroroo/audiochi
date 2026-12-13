/** @jest-environment node */
import { createReports } from "../services/reports";
import { createScoreboard } from "../services/scoreboard";
import { nightRecords, seededRepos } from "../__fixtures__/night";
import { createPeople } from "../services/people";
import { scoreboardView, whoFields, whoView } from "./whoSnored";

const label = (repos, n, verdict, cls = "snore", personId = null) =>
  repos.labels.set({ eventId: `evt_ses_a_${n}`, sessionId: "ses_a", cls, verdict, personId, at: 1 });
const clock = { now: () => 1e12 };

describe("who snored on the report", () => {
  it("no labels: a friendly empty state with the snore count", async () => {
    const { repos, config } = await seededRepos();
    const night = await createReports({ repos, config }).night("2026-12-10");
    expect(whoView(night)).toMatchObject({
      empty: true,
      lead: null,
      line: "You 0 · 21 not sure yet",
      hint: "21 snores tonight. Label a few clips to find out who.",
    });
  });

  it("labels split the night by person and say who leads", async () => {
    const { repos, config } = await seededRepos();
    const people = createPeople({ repos, clock, random: () => 0 });
    const sam = await people.add({ name: "Sam", relation: "roommate" });
    const jo = await people.add({ name: "Jo", relation: null });
    await label(repos, "s0", "me");
    await label(repos, "s1", "partner", "snore", sam.id);
    await label(repos, "s2", "partner", "snore", sam.id);
    await label(repos, "s4", "partner", "snore", jo.id);
    await label(repos, "s3", "notThis");
    const night = await createReports({ repos, config, people }).night("2026-12-10");
    const v = whoView(night);
    expect(v.line).toBe("You 1 · Sam 2 · Jo 1 · 16 not sure yet");
    expect(v.lead).toBe("Mostly Sam, so far");
    expect(v.parts.map((p) => [p.label, p.tone, p.count, p.minutes])).toEqual([
      ["You", "me", 1, "0.5 min"],
      ["Sam", "person", 2, "1.0 min"],
      ["Jo", "person", 1, "0.5 min"],
      ["not sure yet", "unsure", 16, "7.7 min"], // 15 × 30 s + the lone 10 s
    ]);
    expect(v.hint).toBe("Label more snore clips to sharpen this.");
  });

  it("a night without snores has no block", async () => {
    const { repos, config } = await seededRepos([nightRecords({ snore: false })]);
    const night = await createReports({ repos, config }).night("2026-12-10");
    expect(whoView(night)).toBeNull();
  });

  it("all labelled; ties", () => {
    const night = {
      events: [{ id: "a", cls: "snore", start: 0, end: 1000 }],
      labels: [{ eventId: "a", verdict: "me" }],
    };
    expect(whoView(night)).toMatchObject({ lead: "Mostly you, so far", empty: false });
    expect(whoView(night).hint).toMatch(/Every snore labelled/);
    night.events.push({ id: "b", cls: "snore", start: 0, end: 1000 });
    night.labels.push({ eventId: "b", verdict: "partner" });
    expect(whoView(night).lead).toBe("Dead heat so far");
    // an old label without a person is Partner's
    night.labels[0] = { eventId: "a", verdict: "partner" };
    expect(whoView(night)).toMatchObject({ lead: "Mostly Partner, so far", line: /Partner 2/ });
  });
});

describe("weekly scoreboard", () => {
  it("adds up snore labels of recent nights; hidden without labels", async () => {
    const { repos } = await seededRepos();
    const board = createScoreboard({ repos });
    expect(scoreboardView(await board.snoreLabels())).toBeNull();
    await label(repos, "s0", "me");
    await label(repos, "s1", "partner");
    await label(repos, "s2", "partner");
    await label(repos, "c1", "me", "cough");
    const labels = await board.snoreLabels();
    expect(labels).toHaveLength(3);
    const people = await createPeople({ repos, clock }).list(); // old labels → "Partner"
    expect(people).toEqual([{ id: "p_partner", name: "Partner", relation: "partner" }]);
    expect(scoreboardView(labels, people)).toEqual({
      text: "This week: You 1 · Partner 2",
      quip: "Partner leads",
    });
  });

  it("quips for every outcome", () => {
    const l = (v) => ({ cls: "snore", verdict: v });
    expect(scoreboardView([l("me")]).quip).toBe("You lead");
    expect(scoreboardView([l("me"), l("partner")]).quip).toBe("Dead heat");
    const sam = [{ id: "p_s", name: "Sam" }];
    const s = (n) => ({ cls: "snore", verdict: "partner", personId: "p_s", n });
    expect(scoreboardView([l("me"), s(1), s(2)], sam)).toEqual({
      text: "This week: You 1 · Sam 2",
      quip: "Sam leads",
    });
  });

  it("wrapped slide: the leader among everyone, top two scores", () => {
    const people = [
      { id: "p_s", name: "Sam" },
      { id: "p_j", name: "Jo" },
    ];
    expect(whoFields(2, { p_s: 5, p_j: 1 }, people)).toMatchObject({ big: "Sam wins", unit: "5–2" });
    expect(whoFields(3, {}, people)).toMatchObject({ big: "You win", unit: "3–0" });
    expect(whoFields(2, { p_s: 2 }, people).big).toBe("It's a tie");
    expect(whoFields(0, {}, people).big).toBe("Case open");
  });
});
