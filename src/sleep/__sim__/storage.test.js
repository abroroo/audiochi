/** @jest-environment node */
/* Simulated nights with storage faults (docs/sleep/11, scenarios 7 and 8). @slow */
import { createSim, finishNight, runNight } from "./runNight";
import { bursts, train, MIN } from "./script";

const H = 60 * MIN;
const covered = (r) => r.minutes.reduce((s, m) => s + m.coveredSec, 0);

jest.setTimeout(60000);

describe("simulated nights: storage", () => {
  it("7. killed at 03:12, relaunched at 03:20: resume offer, one merged night", async () => {
    const sim = createSim({ sounds: train("snore", 3 * H, 5 * H, 3000, 1000) });
    const go = (ms) => sim.clock.advanceAsync(ms);
    const a = sim.boot();
    a.supervisor.check();
    await go(0);
    a.supervisor.start({});
    await go(4 * H + 12 * MIN); // 03:12
    const killedAt = sim.clock.now();
    await a.kill();
    await go(8 * MIN); // 03:20: the page is opened again

    const b = sim.boot();
    const { closed, offer } = await b.recovery.scan();
    expect(closed).toHaveLength(1);
    expect(offer.sessionId).toBe(closed[0].sessionId);
    expect(killedAt - offer.stoppedAt).toBeLessThanOrEqual(30000); // last heartbeat
    const resumed = await b.recovery.resume(offer.sessionId);
    b.supervisor.check();
    await go(0);
    b.supervisor.start({ continueSession: resumed });
    await go(3 * H + 40 * MIN); // until 07:00
    const r = await finishNight(sim, b);

    expect(r.sessions).toHaveLength(1);
    expect(r.session).toMatchObject({
      status: "closed",
      endReason: "user",
      nightOf: "2026-12-10",
      flags: { resumed: true, short: false },
    });
    expect(r.session.end - r.session.start).toBeCloseTo(8 * H, -4);
    expect(r.gaps).toEqual([
      expect.objectContaining({ cause: "killed", start: offer.stoppedAt, end: killedAt + 8 * MIN }),
    ]);
    // Lost with the page: at most one unflushed batch (10 s) and the open minute.
    expect(covered(r)).toBeGreaterThan(8 * 3600 - 8 * 60 - 2 * 60);
    expect(covered(r)).toBeLessThanOrEqual(8 * 3600 - 8 * 60);
    const before = r.events.filter((e) => e.end < killedAt);
    const after = r.events.filter((e) => e.start > killedAt + 8 * MIN);
    expect(before.length).toBeGreaterThan(0);
    expect(after.length).toBeGreaterThan(0);
    expect(r.episodes.length).toBeGreaterThanOrEqual(2);
    expect(r.clips.length).toBeGreaterThan(0);
    expect(r.clipFiles.sort()).toEqual(r.clips.map((c) => c.id).sort());
  });

  it("8. storage full at 04:00: clips off for the night, records continue", async () => {
    const coughs = bursts("cough", [6 * H, 6 * H + MIN, 6 * H + 2 * MIN], 1000);
    const r = await runNight({
      hours: 8,
      sounds: [...train("snore", 3 * H, 3 * H + 10 * MIN, 3000, 1000), ...coughs],
      faults: [
        {
          at: 5 * H, // 04:00
          run: ({ recordStore }) =>
            recordStore.setFault((op, s) =>
              op === "put" && s === "clipBlobs" ? "QuotaExceededError" : null,
            ),
        },
      ],
    });
    expect(r.state.warnings.map((w) => w.code)).toContain("storageFull");
    expect(r.state.clipsDisabled).toBe(true);
    expect(r.session).toMatchObject({ status: "closed", endReason: "user" });
    expect(r.clips.length).toBeGreaterThan(0);
    expect(r.clips.every((c) => c.start < r.session.start + 5 * H)).toBe(true);
    expect(r.clipFiles.sort()).toEqual(r.clips.map((c) => c.id).sort());
    expect(r.events.filter((e) => e.cls === "cough")).toHaveLength(3);
    expect(r.events.filter((e) => e.cls === "cough").every((e) => e.clipId === null)).toBe(true);
    expect(r.minutes).toHaveLength(8 * 60);
  });
});
