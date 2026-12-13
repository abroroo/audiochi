/** @jest-environment node */
import { makeConfig } from "../core/config";
import { nightRecords, H, MIN } from "../__fixtures__/night";
import { qualityOf, summarizeNight } from "./nightSummary";
import { summaryText } from "./text";
import { groupNights, nightSpan } from "./merge";

const config = makeConfig();
const summarize = (n, labels = []) =>
  summarizeNight({ ...n, sessions: [n.session], labels, config });

describe("night summary", () => {
  it("computes every metric over covered time", () => {
    const s = summarize(nightRecords());
    expect(s.wallMinutes).toBe(480);
    expect(s.gapMinutes).toBe(3);
    expect(s.coveredMinutes).toBe(477);
    expect(s.coveragePct).toBeCloseTo(99.4, 1);
    // one 20-minute stretch (D50): 20 episode members × 30 s = 10 min of sound inside it, over
    // 7.95 covered hours; the lone snore outside an episode is not counted
    expect(s.snoreMinutes).toBe(20);
    expect(s.snoreSoundMinutes).toBe(10);
    expect(s.snoreStretches).toBe(1);
    expect(s.longestStretchMin).toBe(20);
    expect(s.longestStretchAt).toBe(Date.UTC(2026, 11, 11, 0, 20));
    expect(s.snoreMinutesPerHour).toBeCloseTo(20 / (477 / 60), 2);
    expect(s.loudSnorePct).toBe(50);
    expect(s.snoreEpisodes).toBe(1);
    expect(s.longestEpisodeMin).toBe(20);
    expect(s.coughCount).toBe(2);
    expect(s.talkMinutes).toBe(1);
    expect(s.unknownPct).toBe(10);
    expect(s.noiseFloorDb).toBeGreaterThanOrEqual(-55);
    expect(s.confirmedPct).toBeNull();
    expect(s.quality).toBe("good");
    expect(s.short).toBe(false);
    expect(s.firstSnoreAt).toBe(Date.UTC(2026, 11, 11, 0, 20));
    expect(s.snorePeakHour).toBe(Date.UTC(2026, 11, 11, 0, 0)); // 01:00 Berlin
  });

  it("counts labels for confirmed %, and every snore when episodes are not required", () => {
    const n = nightRecords();
    const labels = [
      { verdict: "me" },
      { verdict: "partner" },
      { verdict: "me" },
      { verdict: "notThis" },
    ];
    expect(summarize(n, labels).confirmedPct).toBe(50);
    const loose = makeConfig({ metrics: { snoreRequiresEpisode: false } });
    const s = summarizeNight({ ...n, sessions: [n.session], config: loose });
    // the lone 10 s snore becomes a stretch of its own
    expect(s.snoreMinutes).toBeCloseTo(20 + 10 / 60, 2);
    expect(s.snoreStretches).toBe(2);
  });

  it("is honest about short, empty and partial nights", () => {
    const short = summarize(nightRecords({ hours: 0.2, events: false, gapAt: null }));
    expect(short).toMatchObject({ short: true, eventCount: 0, snoreMinutesPerHour: 0 });
    expect(summaryText(short, "UTC")).toEqual(["Too short to summarise."]);
    const n = nightRecords();
    n.minutes = n.minutes.slice(0, 200); // listened 200 of 480 minutes
    const s = summarize(n);
    expect(s.quality).toBe("poor");
    expect(summaryText(s, "Europe/Berlin")[0]).toBe(
      "Data quality was poor: listened 3 h 20 m of 8 h 0 m.",
    );
  });

  it("grades quality from coverage and unknown share", () => {
    expect(qualityOf(95, 10, config)).toBe("good");
    expect(qualityOf(95, 40, config)).toBe("fair");
    expect(qualityOf(85, 10, config)).toBe("fair");
    expect(qualityOf(50, 10, config)).toBe("poor");
    expect(qualityOf(null, null, config)).toBe("poor");
  });

  it("writes plain sentences in the night's zone", () => {
    const text = summaryText(summarize(nightRecords()), "Europe/Berlin");
    expect(text).toEqual([
      "Snoring started around 01:20 and was most frequent between 01:00 and 02:00.",
      "2 coughs logged.",
      "About 1 min of talking.",
    ]);
    expect(text.join(" ")).not.toMatch(/apnea|diagnos|disease/i);
    const quiet = summarize(nightRecords({ events: false }));
    expect(summaryText(quiet, "UTC")).toEqual(["No snoring was logged."]);
  });

  it("merges sessions sharing a night: summed time, one span with boundaries", () => {
    const a = nightRecords({ hours: 3, gapAt: null });
    const b = nightRecords({ id: "ses_b", start: a.session.end + 10 * MIN, hours: 4, gapAt: null });
    const s = summarizeNight({
      sessions: [a.session, b.session],
      minutes: [...a.minutes, ...b.minutes],
      events: [...a.events, ...b.events],
      episodes: [...a.episodes, ...b.episodes],
      gaps: [],
      config,
    });
    expect(s.wallMinutes).toBe(420);
    expect(s.snoreEpisodes).toBe(2);
    const span = nightSpan([b.session, a.session]);
    expect(span).toMatchObject({
      start: a.session.start,
      end: b.session.end,
      nightOf: "2026-12-10",
    });
    expect(span.boundaries).toHaveLength(2);
    expect(
      groupNights([a.session, b.session, { ...a.session, id: "x", nightOf: "2026-12-11" }]).map(
        (n) => [n.nightOf, n.sessions.length],
      ),
    ).toEqual([
      ["2026-12-11", 1],
      ["2026-12-10", 2],
    ]);
    expect(H).toBe(3600000);
  });
});
