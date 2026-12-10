/** @jest-environment node */
import { createBus } from "../core/bus";
import { EVENTS } from "../core/events";
import { createSessionControls } from "./controls";

function fakeSupervisor(bus, name = "idle", checkTo = "ready") {
  const sup = {
    name,
    signals: [],
    started: null,
    state: () => ({ name: sup.name }),
    check: () => {
      sup.name = checkTo;
      bus.emit(EVENTS.SESSION_STATE, { from: "checking", to: checkTo });
    },
    start: (o) => (sup.started = o),
    signal: (t) => sup.signals.push(t),
  };
  return sup;
}

describe("session controls", () => {
  it("continues a killed night after the checks pass", async () => {
    const bus = createBus();
    const supervisor = fakeSupervisor(bus);
    const recovery = { resume: jest.fn(async (id) => ({ id, status: "arming" })) };
    const c = createSessionControls({ supervisor, recovery, keepAwake: {}, bus });
    expect(await c.continueNight("ses_1")).toBe(true);
    expect(supervisor.started).toEqual({ continueSession: { id: "ses_1", status: "arming" } });
  });

  it("does not re-open the night when the checks fail", async () => {
    const bus = createBus();
    const supervisor = fakeSupervisor(bus, "idle", "failed");
    const recovery = { resume: jest.fn() };
    const c = createSessionControls({ supervisor, recovery, keepAwake: {}, bus });
    expect(await c.continueNight("ses_1")).toBe(false);
    expect(recovery.resume).not.toHaveBeenCalled();
  });

  it("re-takes the wake lock on a tap and nudges recovery", async () => {
    const bus = createBus();
    const supervisor = fakeSupervisor(bus, "recording");
    const keepAwake = {
      acquire: jest.fn().mockResolvedValueOnce(true).mockRejectedValueOnce(new Error("x")),
    };
    const c = createSessionControls({ supervisor, recovery: {}, keepAwake, bus });
    expect(await c.keepAwake()).toBe(true);
    expect(await c.keepAwake()).toBe(false);
    c.nudge();
    expect(supervisor.signals).toEqual(["WAKE_HELD", "VISIBLE"]);
  });
});
