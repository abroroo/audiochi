/** @jest-environment node */
import { longestStretch, loudestOf, snoreStretches, stretchMs } from "./stretches";

const S = 1000;
const ev = (id, start, sec, extra = {}) => ({
  id,
  cls: "snore",
  start: start * S,
  end: (start + sec) * S,
  ...extra,
});

describe("snoring stretches (D50)", () => {
  it("one run of breaths is one stretch, pauses included", () => {
    // 10 breaths of 2 s every 5 s: 50 s of snoring, 20 s of sound
    const events = Array.from({ length: 10 }, (_, i) => ev(`b${i}`, i * 5, 2, { episodeId: "ep1" }));
    const [s] = snoreStretches(events, [{ id: "ep1", start: 0, end: 45 * S }]);
    expect(s).toMatchObject({ id: "ep1", start: 0, end: 47 * S, ms: 47 * S });
    expect(s.events.map((e) => e.id)).toEqual(events.map((e) => e.id));
  });

  it("an event outside every episode is a stretch of its own; overlaps count once", () => {
    const events = [
      ev("a", 0, 10, { episodeId: "ep1" }),
      ev("b", 100, 5),
      ev("c", 8, 20, { episodeId: "ep2" }), // overlaps ep1
    ];
    const episodes = [
      { id: "ep1", start: 0, end: 10 * S },
      { id: "ep2", start: 8 * S, end: 28 * S },
    ];
    const out = snoreStretches(events, episodes);
    expect(out.map((s) => [s.start / S, s.end / S])).toEqual([
      [0, 28],
      [100, 105],
    ]);
    expect(stretchMs(out)).toBe(33 * S);
    expect(longestStretch(out).start).toBe(0);
    expect(snoreStretches([], episodes)).toEqual([]);
    expect(longestStretch([])).toBeNull();
  });

  it("an open episode (no end yet) still spans its events", () => {
    const [s] = snoreStretches([ev("a", 0, 3, { episodeId: "e" }), ev("b", 9, 3, { episodeId: "e" })], [
      { id: "e", start: 0, end: null },
    ]);
    expect(s.ms).toBe(12 * S);
  });

  it("loudest: band first, then peak SNR, earliest on a tie", () => {
    const quiet = ev("q", 0, 1, { band: "quiet", peakSnrDb: 40 });
    const loud = ev("l", 5, 1, { band: "loud", peakSnrDb: 20 });
    const loud2 = ev("l2", 9, 1, { band: "loud", peakSnrDb: 25 });
    expect(loudestOf([quiet, loud, loud2]).id).toBe("l2");
    expect(loudestOf([loud, { ...loud, id: "same" }]).id).toBe("l");
    expect(loudestOf([])).toBeNull();
  });
});
