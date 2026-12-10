/**
 * Runs a whole simulated night: real supervisor, pipeline, worker client, gaps, repos and clip
 * recorder; fake clock, microphone, worker, platform and in-memory disk. Eight hours run in
 * seconds. Faults are scheduled callbacks on the fake clock that flip world switches and fire
 * platform or capture events.
 */
import { createFakeClock } from "../core/clock";
import { makeConfig } from "../core/config";
import { createMemoryRecordStore } from "../store/memoryStore";
import { createScript } from "./script";
import { bootEngine } from "./engine";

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

/** Clock, config, disk and a boot() for one or more engines sharing them. */
export function createSim({ sounds = [], overrides = {} } = {}) {
  const clock = createFakeClock({ now: NIGHT_START, monotonic: 0 });
  const config = makeConfig(overrides);
  const recordStore = createMemoryRecordStore();
  const script = createScript(sounds);
  const boot = () =>
    bootEngine({ clock, config, script, startAt: NIGHT_START, labels: SIM_LABELS, recordStore });
  return { clock, config, recordStore, boot };
}

/** Stop the night, then read back everything that reached storage. */
export async function finishNight(sim, engine) {
  engine.supervisor.stop();
  await sim.clock.advanceAsync(1000);
  await engine.supervisor.dispose();
  const snap = await engine.repos.snapshot();
  return {
    ...snap,
    session: snap.sessions[0],
    state: engine.supervisor.state(),
    states: engine.states,
    warned: engine.warned,
    world: engine.world,
    config: sim.config,
    log: engine.supervisor.log.entries(),
    clipFiles: await engine.clipStore.list(),
  };
}

/**
 * @param {{ sounds?: any[], faults?: { at: number, run: (ctx: any) => void }[], hours?: number,
 *   overrides?: object }} opts  fault times are ms offsets from the start
 */
export async function runNight({ sounds = [], faults = [], hours = 8, overrides = {} } = {}) {
  const sim = createSim({ sounds, overrides });
  const engine = sim.boot();
  const ctx = { ...engine, clock: sim.clock };
  for (const f of faults) sim.clock.setTimeout(() => f.run(ctx), f.at);
  engine.supervisor.check();
  await sim.clock.advanceAsync(0);
  engine.supervisor.start({});
  await sim.clock.advanceAsync(hours * 3600e3);
  return finishNight(sim, engine);
}
