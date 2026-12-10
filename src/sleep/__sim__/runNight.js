/**
 * Runs a whole simulated night: real supervisor, pipeline, worker client and gaps; fake clock,
 * microphone, worker and platform. Eight hours run in seconds. Faults are scheduled callbacks
 * on the fake clock that flip world switches and fire platform or capture events.
 */
import { createBus } from "../core/bus";
import { createFakeClock } from "../core/clock";
import { makeConfig } from "../core/config";
import { createMemoryStore } from "../store/memoryStore";
import { createSupervisor } from "../session/supervisor";
import { createClassifierClient } from "../worker/client";
import { createScript } from "./script";
import { createWorld } from "./world";
import { createFakePlatform } from "./platform";

export const SIM_LABELS = [
  "dog",
  "snoring",
  "coughing",
  "breathing",
  "clock alarm",
  "door wood knock",
  "rain",
];

/** 2026-12-10 23:00 in Berlin (22:00 UTC). */
export const NIGHT_START = Date.UTC(2026, 11, 10, 22, 0, 0);

/**
 * @param {{ sounds?: any[], faults?: { at: number, run: (ctx: any) => void }[], hours?: number,
 *   overrides?: object }} opts  fault times are ms offsets from the start
 */
export async function runNight({ sounds = [], faults = [], hours = 8, overrides = {} } = {}) {
  const clock = createFakeClock({ now: NIGHT_START, monotonic: 0 });
  const config = makeConfig(overrides);
  const bus = createBus();
  const store = createMemoryStore();
  store.attach(bus);
  const states = [];
  bus.on("session/state", (s) => states.push(s));
  const world = createWorld({
    clock,
    config,
    script: createScript(sounds),
    startAt: NIGHT_START,
    labels: SIM_LABELS,
  });
  const platform = createFakePlatform();
  const supervisor = createSupervisor({
    bus,
    clock,
    config,
    platform,
    store,
    makeClassifier: (cb) => createClassifierClient({ spawn: world.spawn, clock, config, ...cb }),
    makeCapture: world.makeCapture,
  });
  const ctx = { world, platform, supervisor, clock };
  for (const f of faults) clock.setTimeout(() => f.run(ctx), f.at);

  supervisor.check();
  await clock.advanceAsync(0);
  supervisor.start({});
  await clock.advanceAsync(hours * 3600e3);
  supervisor.stop();
  await clock.advanceAsync(1000);
  const snap = store.snapshot();
  return {
    ...snap,
    session: snap.sessions[0],
    state: supervisor.state(),
    states,
    world,
    config,
    log: supervisor.log.entries(),
  };
}
