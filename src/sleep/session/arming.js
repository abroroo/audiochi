/**
 * The resource-lifecycle effects: arm (session record, model, capture, wake lock), recover
 * (rebuild capture), drain (close events, gap, capture; write the end) and finalize/release.
 * Outcomes are reported as signals (ARMED, ARM_FAILED, RECOVERED, ...), never thrown.
 */
import { ERROR_CODES, SleepError, toSleepError } from "../core/errors";
import { makeSessionRecord } from "./sessionRecord";
import { SIGNALS as S } from "./names";

/**
 * @param {any} core supervisor internals
 * @param {{ save: (op: string, fn: () => Promise<any>) => Promise<void>,
 *   lastGood: () => number }} helpers
 */
export function createLifecycleEffects(core, { save, lastGood }) {
  const { deps, resources, gaps, heartbeat, watchdog, timers } = core;
  const { clock, config, platform, store, ids, log } = deps;
  const sessionId = () => core.session()?.id;
  const update = (op, patch) => save(op, () => store.sessions.update(sessionId(), patch));

  async function createSession(options) {
    if (platform.singleInstance && !(await platform.singleInstance.acquire())) {
      throw new SleepError(ERROR_CODES.OTHER_INSTANCE, "another window is recording");
    }
    core.options = options;
    core.warnings = []; // the night screen shows tonight's problems, not the checklist
    core.clipsDisabled = !!core.clipsOffTonight;
    const info = platform.info();
    const rec =
      options.continueSession ||
      makeSessionRecord({ ids, now: clock.now(), config, info, options });
    core.setSession(rec);
    gaps.setSession(rec.id);
    if (!options.continueSession) await store.sessions.create(rec);
    const meta = await resources.prepare(rec.id);
    await update("modelVersion", { modelVersion: meta.version || meta.model || "" });
  }

  async function release() {
    timers.clearAll();
    await platform.keepAwake.release().catch(() => {});
    await resources.releaseAll();
    await platform.singleInstance?.release();
  }

  return {
    async arm({ resume, options = {} }) {
      try {
        if (!resume) await createSession(options);
        const { deviceRate } = await resources.openCapture();
        await update("deviceRate", { deviceRate });
        const held = await platform.keepAwake.acquire().catch(() => false);
        core.signal(S.ARMED);
        if (!held) core.signal(S.WAKE_REFUSED);
      } catch (err) {
        const e = toSleepError(err, ERROR_CODES.CAPTURE_FAILED);
        log.error("arm", `${e.code}: ${e.message}`);
        await resources.stopCapture().catch(() => {});
        core.signal(S.ARM_FAILED, { code: e.code });
      }
    },

    async recover() {
      try {
        const { deviceRate } = await resources.recoverCapture();
        log.info("recover", `capture rebuilt at ${deviceRate} Hz`);
        await update("deviceRate", { deviceRate });
        core.signal(S.RECOVERED);
      } catch (err) {
        log.warn("recover", `failed: ${err?.message}`);
        core.signal(S.RECOVERY_FAILED, { code: err?.code });
      }
    },

    async drain({ endReason }) {
      resources.flushDetection(lastGood(), { final: true });
      gaps.close(clock.now());
      await resources.stopCapture().catch((e) => log.warn("drain", e.message));
      resources.flushClips();
      await store.flush?.();
      const end = clock.now();
      const short = end - core.session().start < config.session.minMinutes * 60000;
      await update("end", { end, endReason, flags: { ...core.session().flags, short } });
      core.signal(S.DRAINED);
    },

    async finalize() {
      heartbeat.stop();
      watchdog.stop();
      await update("close", { status: "closed" });
      await release();
      try {
        await deps.afterStop?.(core.session()); // retention, summary (M3)
      } catch (e) {
        log.warn("afterStop", e?.message);
      }
    },

    release,
  };
}
