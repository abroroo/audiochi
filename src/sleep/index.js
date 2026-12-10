/**
 * Engine facade (M1 subset of 10, "Engine facade"): wires the web platform, the inference
 * worker, live capture, the supervisor and the in-memory store. M2 swaps the memory store for
 * IndexedDB; M3 adds reports, clips, labels, tags, settings and data export here.
 */
import { createBus } from "./core/bus";
import { createClock } from "./core/clock";
import { makeConfig } from "./core/config";
import { createWebPlatform } from "./platform";
import { createCapture } from "./capture/capture";
import { createClassifierClient } from "./worker/client";
import { spawnInferenceWorker } from "./worker/spawn";
import { createSupervisor } from "./session/supervisor";
import { createMemoryStore } from "./store/memoryStore";
import { decodeSpace } from "../ml/space";

/**
 * @param {{ config?: any, clock?: any, g?: any }} [opts]
 * @returns {{ supervisor: any, bus: any, store: any, config: any, platform: any,
 *   dispose(): Promise<void> }}
 */
export function createSleepEngine({
  config = makeConfig(),
  clock = createClock(),
  g = globalThis,
} = {}) {
  const bus = createBus();
  const store = createMemoryStore();
  const detach = store.attach(bus);
  const platform = createWebPlatform({ config, clock, g });
  let log = null;

  const supervisor = createSupervisor({
    bus,
    clock,
    config,
    platform,
    store,
    makeClassifier: (callbacks) =>
      createClassifierClient({ spawn: spawnInferenceWorker, clock, config, log, ...callbacks }),
    makeCapture: (handlers) =>
      createCapture({
        config,
        clock,
        captureSource: platform.captureSource,
        log,
        ...platform.audio,
        ...handlers,
      }),
    async loadSpace() {
      const res = await platform.fetchImpl(config.model.spaceUrl);
      if (!res.ok) throw new Error(`space ${res.status}`);
      return decodeSpace(await res.json());
    },
  });
  log = supervisor.log;

  return {
    supervisor,
    bus,
    store,
    config,
    platform,
    async dispose() {
      detach();
      await supervisor.dispose();
    },
  };
}
