// Wires the spike together for one night: session record, journal, audio pipeline, wake lock,
// page events, battery and the 30 s sampler. Recovery runs on visibility/pageshow/resume, on
// context suspension, on track end and on every tick while something is broken.
import { EVT, SAMPLE_INTERVAL_MS, STALL_FACTOR } from "./constants";
import { createAudioPipeline } from "./audioPipeline";
import { createWakeLock } from "./wakeLock";
import { attachPageEvents } from "./lifecycle";
import { createBatteryReader } from "./battery";
import { createSampler } from "./sampler";
import { createJournal } from "./journal";
import { collectSample } from "./collectSample";
import { closeSession, heartbeat, openSession } from "./sessions";

const RECOVER_ON = new Set([EVT.PAGE_SHOW, EVT.PAGE_RESUME, EVT.DEVICE_CHANGE, EVT.TRACK_ENDED]);

/**
 * @param {{ store: import("./memoryStore").SpikeStore, clock: import("./clock").Clock,
 *   platform: object, intervalMs?: number, onChange?: () => void }} deps
 *   platform: { openMic, createContext, connectWorklet, requestWakeLock, getBattery,
 *   doc, win, mediaDevices, ua, hacks: { [flag]: () => Promise<{ stop(): void }> } }
 */
export function createSpikeController(deps) {
  const { store, clock, platform: p, intervalMs = SAMPLE_INTERVAL_MS } = deps;
  const changed = () => deps.onChange?.();
  let session = null;
  let journal = null;
  let lastSample = null;
  let storeErrors = 0;
  let stopping = false;
  /** @type {Array<() => void | Promise<void>>} */
  let teardown = [];

  const log = (type, detail) => {
    journal?.event(type, detail);
    react(type, detail);
    changed();
  };
  const pipeline = createAudioPipeline({ ...p, clock, onEvent: log });
  const wake = createWakeLock({ request: p.requestWakeLock, doc: p.doc, onEvent: log });
  const battery = createBatteryReader({ getBattery: p.getBattery, onEvent: log });

  function react(type, detail) {
    if (!session) return;
    const visible = type === EVT.VISIBILITY && detail?.state === "visible";
    const ctxDown = type === EVT.CTX_STATE && detail?.state !== "running";
    if (visible || ctxDown || RECOVER_ON.has(type)) {
      if (pipeline.needsRecovery()) pipeline.recover(type);
    }
    if (visible || type === EVT.PAGE_SHOW || type === EVT.PAGE_RESUME) sampler.tickNow();
  }

  const sampler = createSampler({
    clock,
    intervalMs,
    stallFactor: STALL_FACTOR,
    onStall: (from, to) => journal?.event(EVT.STALL, { from, to, ms: to - from }),
    onError: (err) => console.error("[sleep-spike] tick failed", err),
    async tick(now) {
      lastSample = await collectSample({ pipeline, wake, doc: p.doc, battery });
      await journal.sample(lastSample);
      await heartbeat(store, session, now).catch(onStoreError);
      if (stopping) return;
      // Not awaited: a resume() that never settles (iOS interruption) must not block ticks.
      if (pipeline.needsRecovery()) pipeline.recover("tick");
      if (!wake.held()) wake.retry();
      changed();
    },
  });

  function onStoreError(err) {
    storeErrors += 1;
    console.error("[sleep-spike] store write failed", err);
    changed();
  }

  async function startHacks(flags) {
    for (const [flag, on] of Object.entries(flags)) {
      if (!on || !p.hacks?.[flag]) continue;
      try {
        const hack = await p.hacks[flag]();
        teardown.push(() => hack.stop());
        log(EVT.HACK_ON, { flag });
      } catch (err) {
        log(EVT.HACK_FAILED, { flag, error: String(err?.name || err) });
      }
    }
  }

  return {
    /**
     * Starts a night. Must run inside a user gesture (mic permission, audio unlock).
     * @param {Record<string, boolean>} flags
     * @returns {Promise<object>} the session record
     */
    async start(flags) {
      if (session) throw new Error("spike already running");
      const s = await openSession({ store, now: clock.now(), flags, ua: p.ua });
      journal = createJournal({ store, clock, sessionId: s.id, onError: onStoreError });
      journal.event(EVT.SESSION_START, { flags });
      try {
        await pipeline.start();
      } catch (err) {
        journal.event(EVT.RECOVER_FAILED, { reason: "start", error: String(err?.name || err) });
        await pipeline.stop();
        await closeSession(store, s, clock.now(), "micFailed");
        journal = null;
        throw err;
      }
      session = s;
      await startHacks(flags);
      teardown.push(attachPageEvents({ ...p, onEvent: log }));
      await wake.enable();
      await sampler.start();
      return s;
    },
    /** @param {string} [reason] @returns {Promise<object|null>} the closed session */
    async stop(reason = "user") {
      if (!session) return null;
      const s = session;
      stopping = true;
      sampler.stop();
      await sampler.tickNow(); // final sample so the report ends at the stop time
      session = null;
      for (const fn of teardown.splice(0)) await fn();
      await Promise.all([pipeline.stop(), wake.disable()]);
      battery.dispose();
      await journal.event(EVT.SESSION_STOP, { reason });
      await closeSession(store, s, clock.now(), reason).catch(onStoreError);
      journal = null;
      stopping = false;
      changed();
      return s;
    },
    status: () => ({
      running: Boolean(session),
      session,
      wakeHeld: wake.held(),
      audio: pipeline.snapshot(),
      lastSample,
      storeErrors,
      journal: journal?.stats() ?? null,
    }),
  };
}
