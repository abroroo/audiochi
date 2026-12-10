/** @jest-environment node */
import { createClipPolicy } from "./policy";
import { makeConfig } from "../core/config";

let n = 0;
const ev = (cls, meanP = 0.9, extra = {}) => ({
  id: `evt_${++n}`,
  cls,
  meanP,
  peakSnrDb: 15,
  unknownShare: 0,
  episodeId: null,
  ...extra,
});
const cfg = (clips = {}) => makeConfig({ clips });

describe("clip policy", () => {
  it("keeps up to the class quota, then replaces the worst with a better clip", () => {
    const p = createClipPolicy(cfg({ quota: { cough: 2 } }));
    expect(p.decide(ev("cough", 0.8), "c1")).toMatchObject({ keep: true, replaces: null });
    expect(p.decide(ev("cough", 0.9), "c2")).toMatchObject({ keep: true });
    expect(p.decide(ev("cough", 0.75), "c3")).toEqual({ keep: false, reason: "quotaFull" });
    const d = p.decide(ev("cough", 0.95), "c4");
    expect(d).toMatchObject({ keep: true, replaces: { clipId: "c1" } });
    expect(
      p
        .kept()
        .map((k) => k.clipId)
        .sort(),
    ).toEqual(["c2", "c4"]);
  });

  it("scores meanP × (1 + SNR/30) and gives the first event of an episode a bonus", () => {
    const p = createClipPolicy(cfg({ quota: { snore: 5 } }));
    const a = p.decide(ev("snore", 0.9, { peakSnrDb: 30, episodeId: "epi_1" }), "a");
    const b = p.decide(ev("snore", 0.9, { peakSnrDb: 30, episodeId: "epi_1" }), "b");
    expect(a.entry.score).toBeCloseTo(1.8 + 0.2);
    expect(b.entry.score).toBeCloseTo(1.8);
  });

  it("enforces the nightly cap across classes, keeping review slots reserved", () => {
    const p = createClipPolicy(cfg({ maxPerNight: 4, reviewSlots: 1 }));
    ["snore", "snore", "cough"].forEach((c, i) => p.decide(ev(c, 0.8), `k${i}`));
    expect(p.decide(ev("other", 0.75), "x")).toEqual({ keep: false, reason: "nightCap" });
    const better = p.decide(ev("other", 0.99), "y");
    expect(better).toMatchObject({ keep: true, entry: { slot: "class" } });
    expect(p.decide(ev("snore", 0.3), "r")).toMatchObject({
      keep: true,
      entry: { slot: "review" },
    });
    expect(p.kept()).toHaveLength(4);
  });

  it("review slots take low-confidence or mostly-unknown events, most uncertain first", () => {
    const p = createClipPolicy(cfg({ reviewSlots: 2 }));
    p.decide(ev("other", 0.65), "r1");
    p.decide(ev("other", 0.9, { unknownShare: 0.6 }), "r2");
    const d = p.decide(ev("snore", 0.3), "r3");
    expect(d).toMatchObject({ keep: true, entry: { slot: "review" }, replaces: { clipId: "r1" } });
  });

  it("talk clips are off unless keepTalk; a zero quota keeps nothing outside review", () => {
    expect(createClipPolicy(cfg({ keepTalk: false })).decide(ev("talk", 0.3), "t")).toEqual({
      keep: false,
      reason: "talkOff",
    });
    const on = createClipPolicy(cfg({ keepTalk: false }), { keepTalk: true });
    expect(on.decide(ev("talk"), "t")).toMatchObject({ keep: true });
    const none = createClipPolicy(cfg({ quota: { alarm: 0 } }));
    expect(none.decide(ev("alarm"), "a")).toEqual({ keep: false, reason: "quota" });
  });

  it("undo gives a failed reservation back and restores what it replaced; seed restores", () => {
    const p = createClipPolicy(cfg({ quota: { cough: 1 } }));
    p.decide(ev("cough", 0.8), "c1");
    const d = p.decide(ev("cough", 0.95), "c2");
    p.undo(d);
    expect(p.kept().map((k) => k.clipId)).toEqual(["c1"]);
    const q = createClipPolicy(cfg({ quota: { cough: 1 } }));
    q.seed([{ id: "c9", eventId: "e", cls: "cough", score: 5, slot: "class" }]);
    expect(q.decide(ev("cough", 0.95), "c10")).toEqual({ keep: false, reason: "quotaFull" });
  });
});
