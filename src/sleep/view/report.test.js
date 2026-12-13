/** @jest-environment node */
import { createReports } from "../services/reports";
import { nightRecords, seededRepos, H, MIN } from "../__fixtures__/night";
import { reportView } from "./report";
import { chartSummary, hourBars, hourTable, legend, timelineRows } from "./timeline";
import { clipRows, pageRows, reviewProgress } from "./clips";
import { nightCards } from "./nights";

async function nightOf(nights) {
  const { repos, config } = await seededRepos(nights);
  await repos.labels.set({
    eventId: "evt_ses_a_c1",
    sessionId: "ses_a",
    cls: "cough",
    verdict: "other",
    relabel: "Dog",
    at: 1,
  });
  const reports = createReports({ repos, config });
  return { night: await reports.night("2026-12-10"), config, reports };
}

describe("report view", () => {
  it("ready: tiles with our metric names, range, quality box with the gap and its cause", async () => {
    const { night, config } = await nightOf();
    const v = reportView(night, { config });
    expect(v).toMatchObject({
      state: "ready",
      title: "Night of Thu 10 Dec",
      range: "23:00 – 07:00",
      multiSession: false,
    });
    expect(v.tiles.map((t) => [t.key, t.value])).toEqual([
      ["snoreTime", "20 m"],
      ["snore", "2.5"],
      ["loud", "50 %"],
      ["coughs", "2"],
      ["talk", "1 m"],
      ["coverage", "99 %"],
    ]);
    expect(v.quality.gaps).toEqual([
      {
        key: expect.any(String),
        time: "02:00–02:03",
        duration: "3 m",
        cause: "Microphone busy (call, alarm or another app)",
      },
    ]);
    expect(v.quality.rows.find((r) => r.label === "Noise floor").value).toMatch(
      /dBFS \(relative\)/,
    );
    expect(JSON.stringify(v)).not.toMatch(/apnea/i);
  });

  it("empty, short, partial and multi-session nights", async () => {
    const quiet = await nightOf([nightRecords({ events: false })]);
    expect(reportView(quiet.night, quiet).emptyText).toMatch(/Quiet night/);
    const short = await nightOf([nightRecords({ hours: 0.1, gapAt: null })]);
    expect(reportView(short.night, short).state).toBe("short");
    const part = nightRecords();
    part.minutes = part.minutes.slice(0, 250);
    const p = await nightOf([part]);
    expect(reportView(p.night, p)).toMatchObject({
      state: "partial",
      partialNote: "Listened 4 h 10 m of 8 h 00 m",
    });
    const a = nightRecords({ hours: 2, gapAt: null });
    const b = nightRecords({ id: "ses_b", start: a.session.end + 20 * MIN, hours: 3, gapAt: null });
    b.session.endReason = "killed";
    const m = await nightOf([a, b]);
    const v = reportView(m.night, m);
    expect(v).toMatchObject({ multiSession: true, sessionsNote: "2 recordings this night" });
    expect(v.quality.notes[0]).toMatch(/stopped unexpectedly at 04:20/);
    expect(timelineRows(m.night).flatMap((r) => r.boundaries)).toHaveLength(1);
  });

  it("counts gaps under a minute in one line instead of listing each", async () => {
    const n = nightRecords();
    const at = n.session.start + 5 * H;
    for (let i = 0; i < 3; i++) {
      n.gaps.push({
        id: `g${i}`,
        sessionId: "ses_a",
        start: at + i * MIN,
        end: at + i * MIN + 1000,
        cause: "unknown",
      });
    }
    const { night, config } = await nightOf([n]);
    const q = reportView(night, { config }).quality;
    expect(q.gaps).toHaveLength(1);
    expect(q.shortGaps).toBe("3 short gaps (under a minute each), 3 s in all");
    const short = await nightOf([nightRecords({ hours: 0.1, gapAt: null, events: false })]);
    const v = reportView(short.night, short);
    expect([v.shortText, v.emptyText, v.partialNote]).toEqual([
      "Too short to summarise.",
      null,
      null,
    ]);
  });

  it("timeline, bars and table describe the same hours", async () => {
    const { night } = await nightOf();
    const rows = timelineRows(night);
    expect(rows.map((r) => r.label)).toEqual([
      "23:00",
      "00:00",
      "01:00",
      "02:00",
      "03:00",
      "04:00",
      "05:00",
      "06:00",
    ]);
    expect(rows[2].ticks.length).toBeGreaterThan(10);
    expect(rows[3].gaps[0].w).toBeCloseTo(3 / 60, 3);
    for (const t of rows.flatMap((r) => r.ticks)) expect(t.x + t.w).toBeLessThanOrEqual(1.0041);
    const { bars, max } = hourBars(night);
    expect(bars[2].total).toBeCloseTo(10, 5);
    expect(max).toBe(10);
    expect(hourTable(night)[2]).toMatchObject({ hour: "01:00", snoreMin: "10.0" });
    expect(hourTable(night)[3].gapMin).toBe("3");
    expect(chartSummary(night)).toMatch(/Most snoring at 01:00: 10.0 min. 1 gap/);
    expect(legend(night).map((l) => l.letter)).toEqual(["C", "S", "T"]);
  });

  it("clip rows: kept clips by default, all events on request, filters and review order", async () => {
    const { night } = await nightOf();
    const rows = clipRows(night);
    expect(rows.map((r) => r.id)).toEqual(["evt_ses_a_s0", "evt_ses_a_c1", "evt_ses_a_t1"]);
    expect(rows[1]).toMatchObject({
      time: "03:00",
      letter: "C",
      verdict: "other",
      verdictText: "Dog",
      clipState: "ready",
    });
    expect(rows[0].band).toBe("light");
    expect(clipRows(night, { review: true })[2].id).toBe("evt_ses_a_c1");
    expect(
      clipRows(night, { filter: "cough", withoutClips: true }).map((r) => r.clipState),
    ).toEqual(["ready", "noClip"]);
    expect(clipRows(night, { filter: "rest" })).toEqual([]);
    expect(reviewProgress(rows)).toBe("1 of 3 labelled");
    expect(pageRows(rows, 2)).toEqual({ rows: rows.slice(0, 2), more: 1 });
    expect(pageRows(rows).more).toBe(0);
  });

  it("night cards for the home list", async () => {
    const { reports } = await nightOf();
    const [card] = nightCards(await reports.recent());
    expect(card).toMatchObject({
      href: "/sleep/night?id=2026-12-10",
      date: "Thu 10 Dec",
      length: "8 h 00 m",
      coverage: "99 %",
    });
    expect(H).toBe(3600000);
  });
});
