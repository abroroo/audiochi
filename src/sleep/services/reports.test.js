/** @jest-environment node */
import { createReports } from "./reports";
import { nightRecords, seededRepos, H, MIN } from "../__fixtures__/night";

describe("reports", () => {
  it("builds a whole night: summary, text, hour rows, merged gaps, clips and labels", async () => {
    const { repos, config } = await seededRepos();
    await repos.labels.set({
      eventId: "evt_ses_a_c1",
      sessionId: "ses_a",
      cls: "cough",
      verdict: "me",
      at: 1,
    });
    const reports = createReports({ repos, config });
    const n = await reports.night("2026-12-10");
    expect(n.summary).toMatchObject({
      coughCount: 2,
      snoreEpisodes: 1,
      labelledCount: 1,
      confirmedPct: 100,
    });
    expect(n.text[0]).toMatch(/^Snoring started around 01:20/);
    expect(n.rows).toHaveLength(8);
    expect(n.rows[0].hour).toBe(23);
    expect(n.gaps).toEqual([expect.objectContaining({ causes: ["muted"] })]);
    expect(n.clips).toHaveLength(3);
    expect(n.labels).toHaveLength(1);
    expect(await reports.night("2020-01-01")).toBeNull();
  });

  it("merges two sessions of one night and lists recent nights newest first", async () => {
    const a = nightRecords({ hours: 2, gapAt: null });
    const b = nightRecords({ id: "ses_b", start: a.session.end + 20 * MIN, hours: 5, gapAt: H });
    const c = nightRecords({ id: "ses_c", start: a.session.start + 24 * H, gapAt: null });
    c.session.nightOf = "2026-12-11";
    const { repos, config } = await seededRepos([a, b, c]);
    const reports = createReports({ repos, config });
    const n = await reports.night("2026-12-10");
    expect(n.sessions.map((s) => s.id)).toEqual(["ses_a", "ses_b"]);
    expect(n.summary.wallMinutes).toBe(420);
    const recent = await reports.recent();
    expect(recent.map((r) => [r.nightOf, r.sessionCount])).toEqual([
      ["2026-12-11", 1],
      ["2026-12-10", 2],
    ]);
    expect(recent[1].summary.wallMinutes).toBe(420);
  });

  it("stores a session's own summary when it stops, and reuses it in lists", async () => {
    const { repos, config } = await seededRepos();
    const reports = createReports({ repos, config });
    const s = await reports.storeSummary("ses_a");
    expect((await repos.sessions.get("ses_a")).summary).toEqual(s);
    expect((await reports.recent())[0].summary).toEqual(s);
    expect(await reports.storeSummary("nope")).toBeNull();
  });
});
