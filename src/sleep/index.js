/**
 * Engine facade (10, "Engine facade"): wires the web platform, storage (IndexedDB records,
 * OPFS/IDB clips), the inference worker, live capture, the clip recorder, the supervisor,
 * launch recovery, the service worker and the services the screens use (reports, clips,
 * labels, tags, preferences, data). Hooks in src/hooks/sleep are its only callers.
 */
import { createBus } from "./core/bus";
import { createClock } from "./core/clock";
import { makeConfig } from "./core/config";
import { createIds } from "./core/ids";
import { createLog } from "./core/log";
import { EVENTS } from "./core/events";
import { createWebPlatform } from "./platform";
import { createCapture } from "./capture/capture";
import { createClassifierClient } from "./worker/client";
import { spawnInferenceWorker } from "./worker/spawn";
import { createSupervisor } from "./session/supervisor";
import { createLaunchRecovery } from "./session/launchRecovery";
import { createSessionControls } from "./session/controls";
import { ACTIVE_STATES, STATES } from "./session/names";
import { createClipRecorder } from "./clips/clipRecorder";
import { createStorage } from "./store";
import { createServices } from "./services";
import { parseWav } from "./clips/wav";
import { peaks } from "./clips/peaks";
import { decodeSpace } from "../ml/space";

/**
 * @param {{ config?: any, clock?: any, g?: any }} [opts]
 */
export function createSleepEngine({
  config = makeConfig(),
  clock = createClock(),
  g = globalThis,
} = {}) {
  const bus = createBus();
  const ids = createIds({ clock });
  const platform = createWebPlatform({ config, clock, g });
  let supervisor = null;
  let storage = null;
  const log = createLog({
    clock,
    capacity: config.log.capacity,
    bus,
    onEntry: (e) => storage?.repos.logs.add(supervisor?.sessionId() ?? null, e),
  });
  storage = createStorage({
    factory: platform.indexedDB.factory,
    IDBKeyRange: platform.indexedDB.KeyRange,
    persistence: platform.persistence,
    clock,
    config,
    bus,
    log,
    onVersionChange: (why) =>
      bus.emit(EVENTS.SESSION_WARNING, { code: "storageUpdated", detail: why }),
  });
  const { repos } = storage;
  const detach = repos.attach(bus);
  const busy = () => [...ACTIVE_STATES, STATES.STOPPING].includes(supervisor.state().name);
  const sw = platform.serviceWorker({ isBusy: busy, log });
  const wav = { decodeWav: parseWav, peaks }; // for the share card (D32)
  const services = createServices({ storage, config, clock, log, platform, wav });
  const { prefs, reports } = services;

  supervisor = createSupervisor({
    bus,
    clock,
    config,
    platform,
    store: repos,
    ids,
    log,
    storage: { open: storage.open, quota: storage.quota },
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
    // Tonight's clip recorder follows the person's settings (keep talk, retention days).
    makeClipRecorder: ({ sessionId, isDisabled }) =>
      createClipRecorder({
        bus,
        config: makeConfig(prefs.nightOverrides(), { log }),
        ids,
        sessionId,
        clipStore: storage.clipStore,
        repos,
        isDisabled,
        log,
      }),
    async loadSpace() {
      const res = await platform.fetchImpl(config.model.spaceUrl);
      if (!res.ok) throw new Error(`space ${res.status}`);
      return decodeSpace(await res.json());
    },
    afterStop: async (session) => {
      sw.applyIfIdle();
      if (session) await reports.storeSummary(session.id);
      await storage.retention.run();
    },
  });
  const recovery = createLaunchRecovery({ repos, clock, config, ids, log });
  const offLife = platform.lifecycle.on((type) => {
    if (type === "PAGE_HIDE" || type === "HIDDEN") repos.flush();
  });

  return {
    supervisor,
    bus,
    store: repos,
    storage,
    config,
    platform,
    sw,
    ...services,
    /**
     * Run once when the app opens: close killed sessions (maybe offer to continue one), load
     * the person's settings, check for eviction, clean up clips, and register the service
     * worker on /sleep routes.
     * @returns {Promise<{ closed: any[], offer: any, prefs: any, historyCleared: boolean }>}
     */
    async launch() {
      const result = await recovery.scan();
      await prefs.load();
      const loaded = await prefs.adoptReturning();
      const historyCleared = await services.eviction.check();
      storage.retention.run().catch((e) => log.warn("retention", e.message));
      if (platform.path().startsWith(config.sw.scope)) {
        await sw.register().catch((e) => log.warn("sw", e.message));
      }
      return { ...result, prefs: loaded, historyCleared };
    },
    ...createSessionControls({ supervisor, recovery, keepAwake: platform.keepAwake, bus, log }),
    data: { ...services.data, exportJson: storage.exportJson, importJson: storage.importJson },
    async dispose() {
      offLife();
      detach();
      await supervisor.dispose();
      await storage.close();
    },
  };
}
