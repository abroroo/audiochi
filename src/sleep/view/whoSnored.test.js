/** @jest-environment node */
import { createReports } from "../services/reports";
import { createScoreboard } from "../services/scoreboard";
import { nightRecords, seededRepos } from "../__fixtures__/night";
import { scoreboardView, whoView } from "./whoSnored";

const label = (repos, n, verdict, cls = "snore") =>
  repos.labels.set({ eventId: `evt_ses_a_${n}`, sessionId: "ses_a", cls, verdict, at: 1 });

describe("who snored on the report", () => {
  it("no labels: a friendly empty state with the snore count", async () => {
    const { repos, config } = await seededRepos();
    const night = await createReports({ repos, config }).night("2026-12-10");
    expect(whoView(night)).toMatchObject({
      empty: true,
      lead: null,
      line: "You 0 · Partner 0 · 21 not sure yet",
      hint: "21 snores tonight. Label a few clips Me or Partner to find out who.",
    });
  });

  it("labels split the night and say who leads", async () => {
    const { repos, config } = await seededRepos();
    await label(repos, "s0", "me");
    await label(repos, "s1", "partner");
    await label(repos, "s2", "partner");
    await label(repos, "s3", "notThis");
    const night = await createReports({ repos, config }).night("2026-12-10");
    const v = whoView(night);
    expect(v.line).toBe("You 1 · Partner 2 · 17 not sure yet");
    expect(v.lead).toBe("Mostly your partner, so far");
    expect(v.parts.map((p) => [p.label, p.count, p.minutes])).toEqual([
      ["You", 1, "0.5 min"],
      ["Partner", 2, "1.0 min"],
      ["not sure yet", 17, "8.2 min"], // 16 × 30 s + the lone 10 s,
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
    expect(scoreboardView(labels)).toEqual({
      text: "This week: You 1 · Partner 2",
      quip: "Partner leads",
    });
  });

  it("quips for every outcome", () => {
    const l = (v) => ({ cls: "snore", verdict: v });
    expect(scoreboardView([l("me")]).quip).toBe("You lead");
    expect(scoreboardView([l("me"), l("partner")]).quip).toBe("Dead heat");
  });
});
