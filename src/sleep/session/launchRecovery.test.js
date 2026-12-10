/** @jest-environment node */
import { createLaunchRecovery, morningAfter } from "./launchRecovery";
import { createSimStore } from "../__sim__/store";
import { createFakeClock } from "../core/clock";
import { createBus } from "../core/bus";
import { createIds } from "../core/ids";
import { makeConfig } from "../core/config";

const MIN = 60000;
const START = Date.UTC(2026, 11, 10, 22, 0); // 23:00 in Berlin

async function setup(nowOffset, sessions) {
  const clock = createFakeClock({ now: START + nowOffset });
  const config = makeConfig();
  const { repos } = createSimStore({ clock, config, bus: createBus() });
  for (const s of sessions) {
    await repos.sessions.create({
      start: START,
      end: null,
      status: "recording",
      nightOf: "2026-12-10",
      tz: "Europe/Berlin",
      lastHeartbeatAt: START + 252 * MIN,
      flags: {},
      ...s,
    });
  }
  await repos.gaps.put({
    id: "g1",
    sessionId: "s1",
    start: START + 250 * MIN,
    end: null,
    cause: "muted",
  });
  const recovery = createLaunchRecovery({ repos, clock, config, ids: createIds({ clock }) });
  return { recovery, repos };
}

describe("launch recovery", () => {
  it("morningAfter is session.morningHour local time on the next day, across DST", () => {
    expect(morningAfter("2026-12-10", 6, "Europe/Berlin")).toBe(Date.UTC(2026, 11, 11, 5));
    expect(morningAfter("2026-03-28", 6, "Europe/Berlin")).toBe(Date.UTC(2026, 2, 29, 4));
    expect(morningAfter("2026-12-10", 6, "UTC")).toBe(Date.UTC(2026, 11, 11, 6));
  });

  it("closes a killed session at its last heartbeat, closes open gaps, offers resume", async () => {
    const { recovery, repos } = await setup(260 * MIN, [{ id: "s1" }]);
    const r = await recovery.scan();
    expect(r.offer).toEqual({
      sessionId: "s1",
      stoppedAt: START + 252 * MIN,
      nightOf: "2026-12-10",
    });
    expect(await repos.sessions.get("s1")).toMatchObject({
      status: "closed",
      end: START + 252 * MIN,
      endReason: "killed",
      flags: { short: false },
    });
    expect((await repos.gaps.bySession("s1"))[0].end).toBe(START + 252 * MIN);
    expect(await recovery.scan()).toEqual({ closed: [], offer: r.offer }); // stable on rescan
  });

  it("does not offer resume after the window or after the morning", async () => {
    expect((await (await setup(400 * MIN, [{ id: "s1" }])).recovery.scan()).offer).toBeNull();
    const morning = await setup(8 * 60 * MIN, [{ id: "s1", lastHeartbeatAt: START + 470 * MIN }]);
    expect((await morning.recovery.scan()).offer).toBeNull();
  });

  it("offers only the newest of several orphans", async () => {
    const { recovery } = await setup(260 * MIN, [
      { id: "s0", start: START - 86400e3, lastHeartbeatAt: START - 80000e3, nightOf: "2026-12-09" },
      { id: "s1" },
    ]);
    const r = await recovery.scan();
    expect(r.closed.map((c) => c.sessionId)).toEqual(["s0", "s1"]);
    expect(r.offer.sessionId).toBe("s1");
  });

  it("resume re-opens the session with a killed gap up to now", async () => {
    const { recovery, repos } = await setup(260 * MIN, [{ id: "s1" }]);
    await recovery.scan();
    const rec = await recovery.resume("s1");
    expect(rec).toMatchObject({ id: "s1", status: "arming", end: null, flags: { resumed: true } });
    const killed = (await repos.gaps.bySession("s1")).find((g) => g.cause === "killed");
    expect(killed).toMatchObject({ start: START + 252 * MIN, end: START + 260 * MIN });
  });
});
