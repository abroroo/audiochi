/** @jest-environment node */
import { createSupervisor } from "./supervisor";
import { createEffects } from "./effects";
import { createBus } from "../core/bus";
import { createFakeClock } from "../core/clock";
import { makeConfig } from "../core/config";
import { EVENTS } from "../core/events";
import { createSimStore } from "../__sim__/store";
import { createClassifierClient } from "../worker/client";
import { createWorld } from "../__sim__/world";
import { createFakePlatform } from "../__sim__/platform";
import { createScript } from "../__sim__/script";
import { SIM_LABELS, NIGHT_START } from "../__sim__/runNight";

async function setup(overrides = {}, { storeOverride } = {}) {
  const clock = createFakeClock({ now: NIGHT_START });
  const config = makeConfig(overrides);
  const bus = createBus();
  const store = storeOverride || createSimStore({ clock, config, bus }).repos;
  const world = createWorld({
    clock,
    config,
    script: createScript([]),
    startAt: NIGHT_START,
    labels: SIM_LABELS,
  });
  const platform = createFakePlatform();
  const warnings = [];
  bus.on(EVENTS.SESSION_WARNING, (w) => warnings.push(w.code));
  const sup = createSupervisor({
    bus,
    clock,
    config,
    platform,
    store,
    makeCapture: world.makeCapture,
    makeClassifier: (cb) => createClassifierClient({ spawn: world.spawn, clock, config, ...cb }),
  });
  const go = (ms = 100) => clock.advanceAsync(ms);
  sup.check();
  await go(0);
  return { clock, config, bus, store, world, platform, sup, go, warnings };
}

const started = async (...a) => {
  const t = await setup(...a);
  t.sup.start({});
  await t.go(1000);
  return t;
};

describe("supervisor", () => {
  it("pauses with a paused gap and resumes the same session", async () => {
    const { sup, go, store } = await started();
    sup.pause();
    await go(60_000);
    expect(sup.state()).toMatchObject({ name: "paused", gapOpen: { cause: "paused" } });
    const id = sup.state().sessionId;
    sup.resume();
    await go(1000);
    expect(sup.state()).toMatchObject({ name: "recording", sessionId: id, gapOpen: null });
    const [gap] = (await store.snapshot()).gaps;
    expect((gap.end - gap.start) / 1000).toBeCloseTo(60, 0);
    sup.stop();
    await go(100);
    expect((await store.snapshot()).sessions[0]).toMatchObject({
      status: "closed",
      flags: { short: true },
    });
  });

  it("goes to failed and deletes the session when arming fails", async () => {
    const t = await setup();
    t.world.failOpens = 1;
    t.sup.start({});
    await t.go(100);
    expect(t.sup.state()).toMatchObject({ name: "failed", failure: "captureFailed" });
    expect((await t.store.snapshot()).sessions).toEqual([]);
  });

  it("warns on storage full and disables clips; stops after repeated storage errors", async () => {
    const { sup, bus, go, warnings } = await started();
    bus.emit(EVENTS.STORE_ERROR, { op: "x", store: "events", error: "QuotaExceededError" });
    expect(sup.state()).toMatchObject({ name: "recording", clipsDisabled: true });
    expect(warnings).toContain("storageFull");
    for (let i = 0; i < 5; i++)
      bus.emit(EVENTS.STORE_ERROR, { op: "x", store: "events", error: "Boom" });
    await go(100);
    expect(sup.state().name).toBe("stopped");
  });

  it("stops with endReason battery when unplugged and nearly empty", async () => {
    const { sup, go, platform, store, warnings } = await started();
    platform.state.charging = false;
    platform.state.level = 0.5;
    platform.power.fire();
    await go(10);
    expect(warnings).toContain("notCharging");
    platform.state.level = 0.03;
    platform.power.fire();
    await go(100);
    expect((await store.snapshot()).sessions[0].endReason).toBe("battery");
  });

  it("retries a refused wake lock every wake.retrySec", async () => {
    const t = await setup();
    t.platform.state.wakeOk = false;
    t.sup.start({});
    await t.go(1000);
    expect(t.warnings).toContain("wakeLockRefused");
    t.platform.state.wakeOk = true;
    await t.go(60_000);
    expect(t.platform.keepAwake.held()).toBe(true);
    t.platform.keepAwake.lose();
    expect(t.warnings).toContain("wakeLockLost");
    t.platform.lifecycle.fire("VISIBLE");
    await t.go(10);
    expect(t.platform.keepAwake.held()).toBe(true);
  });

  it("rebuilds on a device change with a device gap", async () => {
    const { sup, go, world, store } = await started();
    world.handles.onDevice();
    await go(1000);
    expect(sup.state().name).toBe("recording");
    expect((await store.snapshot()).gaps.map((g) => g.cause)).toEqual(["device"]);
  });

  it("records a clock jump as a suspended gap", async () => {
    const { clock, go, store } = await started();
    clock.jumpWall(5 * 60_000);
    await go(2000);
    expect((await store.snapshot()).gaps).toMatchObject([
      { cause: "suspended", detail: "clockJump" },
    ]);
  });

  it("stops at the planned end and at the maximum duration", async () => {
    const t = await setup();
    t.sup.start({ plannedEnd: NIGHT_START + 30 * 60_000 });
    await t.go(31 * 60_000);
    expect((await t.store.snapshot()).sessions[0].endReason).toBe("planned");
    const u = await started({ session: { maxHours: 1 } });
    await u.go(3600e3);
    expect((await u.store.snapshot()).sessions[0].endReason).toBe("maxDuration");
  });

  it("publishes store errors from session writes instead of swallowing them", async () => {
    const t = await setup();
    const { store } = t;
    const errors = [];
    t.bus.on(EVENTS.STORE_ERROR, (e) => errors.push(e.op));
    store.sessions.update = async () => {
      throw Object.assign(new Error("nope"), { name: "UnknownError" });
    };
    t.sup.start({});
    await t.go(31_000);
    expect(errors).toEqual(expect.arrayContaining(["deviceRate", "status", "heartbeat"]));
  });

  it("ignores commands that make no sense in the current state", async () => {
    const t = await setup();
    t.sup.pause();
    t.sup.resume();
    expect(t.sup.state().name).toBe("ready");
    await t.sup.dispose();
  });

  it("rejects unknown effects", () => {
    const fx = createEffects({
      deps: { bus: {}, clock: {}, config: {}, platform: {}, store: {}, ids: {}, log: {} },
      resources: {},
      gaps: {},
      heartbeat: {},
      watchdog: {},
      timers: {},
    });
    expect(() => fx.run({ type: "NOPE" })).toThrow(/no runner/);
    expect(fx.types()).toHaveLength(24);
  });
});
