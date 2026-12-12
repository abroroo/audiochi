/** @jest-environment node */
/* Simulated nights (docs/sleep/11, scenarios 1–6). @slow: each runs hours of audio in seconds.
 */
import { runNight } from "./runNight";
import { bursts, train, MIN } from "./script";

const H = 60 * MIN;
const covered = (r) => r.minutes.reduce((s, m) => s + m.coveredSec, 0);
const classSec = (r, c) => r.minutes.reduce((s, m) => s + m.secondsByClass[c], 0);
const sum = (r, k) => r.minutes.reduce((s, m) => s + m[k], 0);
const at = (ms, run) => ({ at: ms, run });

jest.setTimeout(60000);

describe("simulated nights", () => {
  it("1. quiet night: empty report, coverage 100 %", async () => {
    const r = await runNight({ hours: 8 });
    expect(r.state.name).toBe("stopped");
    expect(r.session).toMatchObject({ status: "closed", endReason: "user", nightOf: "2026-12-10" });
    expect(r.events).toEqual([]);
    expect(r.episodes).toEqual([]);
    expect(r.gaps).toEqual([]);
    expect(covered(r)).toBeGreaterThan(8 * 3600 - 1);
    expect(r.minutes).toHaveLength(8 * 60);
    // every minute carries its spectrum for the night landscape (D38)
    expect(r.minutes.every((m) => typeof m.spectrum === "string" && m.spectrum.length === 44)).toBe(true);
    // Quiet windows are still sampled (one in 30), so "nothing happened" is measured.
    expect(sum(r, "windowsClassified")).toBeGreaterThan(900);
    expect(sum(r, "windowsClassified")).toBeLessThan(1000);
  });

  it("2. snore train, 3 s period for 20 min: one regular episode, correct minutes", async () => {
    const r = await runNight({
      hours: 3,
      sounds: train("snore", 2 * H, 2 * H + 20 * MIN, 3000, 1000),
    });
    expect(r.episodes).toHaveLength(1);
    const [ep] = r.episodes;
    expect(ep).toMatchObject({ regular: true, medianPeriodSec: 3 });
    expect((ep.end - ep.start) / MIN).toBeCloseTo(20, 0);
    expect(r.events.every((e) => e.cls === "snore" && e.episodeId === ep.id)).toBe(true);
    expect(classSec(r, "snore")).toBeGreaterThan(20 * 60 - 5);
    expect(classSec(r, "snore")).toBeLessThan(20 * 60 + 5);
    const snoreMinutes = r.minutes.filter((m) => m.secondsByClass.snore > 0);
    expect(snoreMinutes.length).toBeGreaterThanOrEqual(20);
    expect(snoreMinutes.length).toBeLessThanOrEqual(21);
    expect(r.gaps).toEqual([]);
  });

  it("3. irregular loud bangs: other events, no episode, no snore", async () => {
    const offsets = [];
    let t = 30 * MIN;
    for (let i = 0; i < 25; i++) offsets.push((t += 20000 + ((i * 7919) % 11) * 23000));
    const r = await runNight({ hours: 3, sounds: bursts("bang", offsets, 500) });
    expect(r.events).toHaveLength(25);
    expect(r.events.every((e) => e.cls === "other")).toBe(true);
    expect(r.episodes).toEqual([]);
    expect(classSec(r, "snore")).toBe(0);
    expect(sum(r, "windowsClassified")).toBeGreaterThan(25 * 2);
  });

  it("4. phone call at 02:00 for 3 min: muted gap, recovery, metrics exclude it", async () => {
    const r = await runNight({
      hours: 4,
      faults: [
        at(2 * H, ({ world }) => ((world.muted = true), world.handles.onTrack("mute"))),
        at(
          2 * H + 3 * MIN,
          ({ world }) => ((world.muted = false), world.handles.onTrack("unmute")),
        ),
      ],
    });
    expect(r.gaps).toHaveLength(1);
    const [gap] = r.gaps;
    expect(gap.cause).toBe("muted");
    expect((gap.start - r.session.start) / 1000).toBeCloseTo(2 * 3600, -1);
    expect((gap.end - gap.start) / 1000).toBeGreaterThanOrEqual(180);
    expect((gap.end - gap.start) / 1000).toBeLessThan(182);
    expect(r.states.map((s) => s.to)).toEqual(
      expect.arrayContaining(["interrupted", "recovering"]),
    );
    expect(covered(r)).toBeGreaterThan(4 * 3600 - 183);
    expect(covered(r)).toBeLessThan(4 * 3600 - 179);
    expect(r.state.name).toBe("stopped");
  });

  it("5. track ended, recovery fails 5 times, then VISIBLE: recovers with one merged gap", async () => {
    const r = await runNight({
      hours: 2,
      overrides: { recovery: { maxAttempts: 5 } },
      faults: [
        at(
          H,
          ({ world }) => (
            (world.ended = true), (world.failOpens = 5), world.handles.onTrack("ended")
          ),
        ),
        at(H + 10 * MIN, ({ platform }) => platform.lifecycle.fire("VISIBLE")),
      ],
    });
    const failures = r.log.filter((l) => l.message.includes("(RECOVERY_FAILED)"));
    expect(failures).toHaveLength(5);
    // The give-up warning was shown, then cleared when the audio came back.
    expect(r.warned).toContain("recoveryGaveUp");
    expect(r.state.warnings.map((w) => w.code)).not.toContain("recoveryGaveUp");
    expect(r.gaps).toHaveLength(1);
    expect(r.gaps[0].cause).toBe("ended");
    expect((r.gaps[0].end - r.gaps[0].start) / MIN).toBeCloseTo(10, 0);
    expect(r.states.filter((s) => s.to === "recording")).toHaveLength(2);
    expect(covered(r)).toBeCloseTo(2 * 3600 - 600, -1);
  });

  it("6. worker crash: model gap, restart, detection continues", async () => {
    const r = await runNight({
      hours: 2,
      sounds: train("snore", 50 * MIN, 70 * MIN, 3000, 1000),
      faults: [at(H, ({ world }) => world.crashWorker())],
    });
    expect(r.world.workersSpawned).toBe(2);
    expect(r.gaps).toHaveLength(1);
    const [gap] = r.gaps;
    expect(gap.cause).toBe("model");
    expect((gap.start - r.session.start) / 1000).toBeCloseTo(3600, -1);
    expect((gap.end - gap.start) / 1000).toBeLessThan(10);
    expect(r.state.name).toBe("stopped");
    expect(r.states.some((s) => s.to === "interrupted")).toBe(false);
    expect(classSec(r, "snore")).toBeGreaterThan(19 * 60);
    expect(sum(r, "windowsSkipped")).toBeGreaterThan(0);
  });
});
