// Owns the mic stream, the single AudioContext and the RMS worklet link. Logs track and context
// events (those objects get replaced on recovery, so their listeners live here) and recovers:
// resume a stopped context, rebuild a closed one, re-request the mic when the track ended.
import { EVT } from "./constants";
import { createLevelAccumulator } from "./level";

/**
 * @typedef {{ openMic: () => Promise<MediaStream>, createContext: () => AudioContext,
 *   connectWorklet: (ctx: AudioContext, stream: MediaStream, onMsg: (m: any) => void)
 *     => Promise<{ disconnect(): void }>,
 *   onEvent: (type: string, detail?: object) => void,
 *   clock?: import("./clock").Clock, recoverTimeoutMs?: number }} PipelineDeps
 */

/** @param {PipelineDeps} deps */
export function createAudioPipeline(deps) {
  const { openMic, createContext, connectWorklet, onEvent, clock, recoverTimeoutMs = 8000 } = deps;
  const level = createLevelAccumulator();
  /** @type {MediaStream|null} */ let stream = null;
  /** @type {MediaStreamTrack|null} */ let track = null;
  /** @type {AudioContext|null} */ let ctx = null;
  /** @type {{ disconnect(): void }|null} */ let link = null;
  /** @type {Promise<boolean>|null} */ let recovering = null;
  let stopped = false;

  const onMute = () => onEvent(EVT.TRACK_MUTE);
  const onUnmute = () => onEvent(EVT.TRACK_UNMUTE);
  const onEnded = () => onEvent(EVT.TRACK_ENDED);
  const onState = () => onEvent(EVT.CTX_STATE, { state: ctx?.state });

  async function openTrack() {
    if (track) unbindTrack();
    stream = await openMic();
    track = stream.getAudioTracks()[0] || null;
    if (!track) throw new Error("no audio track");
    track.addEventListener("mute", onMute);
    track.addEventListener("unmute", onUnmute);
    track.addEventListener("ended", onEnded);
  }

  function unbindTrack() {
    track?.removeEventListener("mute", onMute);
    track?.removeEventListener("unmute", onUnmute);
    track?.removeEventListener("ended", onEnded);
    stream?.getTracks().forEach((t) => t.stop());
  }

  async function openContext() {
    ctx?.removeEventListener("statechange", onState);
    ctx = createContext();
    ctx.addEventListener("statechange", onState);
  }

  async function wire() {
    link?.disconnect();
    link = await connectWorklet(ctx, stream, (m) => level.add(m));
    if (ctx.state !== "running") await ctx.resume();
  }

  async function doRecover(reason) {
    const before = describe();
    onEvent(EVT.RECOVER_TRY, { reason, ...before });
    try {
      let rewire = false;
      if (!ctx || ctx.state === "closed") {
        await openContext();
        rewire = true;
      }
      if (!track || track.readyState === "ended") {
        await openTrack();
        onEvent(EVT.RECOVER_MIC, { reason });
        rewire = true;
      }
      if (rewire) await wire();
      else if (ctx.state !== "running") await ctx.resume();
      if (before.ctxState !== "running") onEvent(EVT.RECOVER_RESUMED, { state: ctx.state });
      return ctx.state === "running";
    } catch (err) {
      onEvent(EVT.RECOVER_FAILED, { reason, error: String(err?.name || err) });
      return false;
    }
  }

  /** resume() can hang forever during an iOS interruption; give up so the next try can run. */
  function withTimeout(promise, reason) {
    if (!clock) return promise;
    let id;
    const timeout = new Promise((resolve) => {
      id = clock.setTimeout(() => {
        onEvent(EVT.RECOVER_FAILED, { reason, error: "timeout" });
        resolve(false);
      }, recoverTimeoutMs);
    });
    return Promise.race([promise, timeout]).finally(() => clock.clearTimeout(id));
  }

  function describe() {
    return {
      ctxState: ctx?.state ?? "none",
      trackReadyState: track?.readyState ?? "none",
      trackMuted: track ? track.muted : null,
    };
  }

  return {
    /** Opens mic + context + worklet. Call from a user gesture. Throws on failure. */
    async start() {
      stopped = false;
      await openTrack();
      await openContext();
      await wire();
    },
    /** @returns {boolean} true when the context is not running or the track ended */
    needsRecovery() {
      if (stopped) return false;
      return !ctx || ctx.state !== "running" || !track || track.readyState === "ended";
    },
    /** One recovery at a time; concurrent callers share the attempt. @returns {Promise<boolean>} */
    recover(reason) {
      if (stopped) return Promise.resolve(false);
      if (!recovering) {
        recovering = withTimeout(doRecover(reason), reason).finally(() => (recovering = null));
      }
      return recovering;
    },
    takeLevel: () => level.take(),
    /** @returns {{ ctxState: string, trackReadyState: string, trackMuted: boolean|null,
     *   sampleRate: number|null }} */
    snapshot: () => ({ ...describe(), sampleRate: ctx?.sampleRate ?? null }),
    async stop() {
      stopped = true;
      link?.disconnect();
      link = null;
      unbindTrack();
      track = null;
      ctx?.removeEventListener("statechange", onState);
      await ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}
