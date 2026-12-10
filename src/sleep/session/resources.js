/**
 * The per-session resources the supervisor owns: classifier (worker), detection pipeline and
 * capture. Created lazily at the first arm, kept across pause/resume and recovery (so the noise
 * floor and open episodes survive a short gap), released at the end.
 */
import { createBufferPool } from "../capture/bufferPool";
import { createPipeline } from "../detect/pipeline";
import { createMinuteAggregator } from "../analytics/minuteAggregator";
import { EVENTS } from "../core/events";
import { SIGNALS as S } from "./names";
import { loadModel } from "./model";

const TRACK = { mute: S.TRACK_MUTED, unmute: S.TRACK_UNMUTED, ended: S.TRACK_ENDED };
const CONTEXT = {
  suspended: S.CONTEXT_SUSPENDED,
  interrupted: S.CONTEXT_INTERRUPTED,
  running: S.CONTEXT_RUNNING,
};

/**
 * @param {{ deps: any, signal: (type: string, payload?: object) => void,
 *   onLevel: (dbfs: number, at: number) => void, clipsDisabled?: () => boolean }} args
 *   deps.makeClipRecorder (optional) builds the session's clip recorder
 */
export function createResources({ deps, signal, onLevel, clipsDisabled = () => false }) {
  const { config, bus, ids, log } = deps;
  let classifier = null;
  let meta = null;
  let space = null;
  let pipeline = null;
  let capture = null;
  let clips = null;

  async function ensureModel() {
    if (classifier) return meta;
    ({ classifier, meta, space } = await loadModel({ deps, signal }));
    return meta;
  }

  function ensurePipeline(sessionId) {
    if (pipeline) return pipeline;
    const size = Math.round(config.detect.windowSec * config.capture.modelRate);
    const pool = createBufferPool({ size, count: config.capture.poolSize });
    const onMinute = (m) => bus.emit(EVENTS.MINUTE_CLOSED, m);
    const aggregator = createMinuteAggregator({ config, sessionId, onMinute });
    pipeline = createPipeline({
      config,
      bus,
      ids,
      sessionId,
      meta,
      space,
      pool,
      log,
      aggregator,
      classify: (pcm) => classifier.classify(pcm),
    });
    return pipeline;
  }

  function onBlock(block) {
    if (!pipeline) return;
    clips?.pushBlock(block.pcm, block.at);
    const dbfs = pipeline.pushBlock(block);
    onLevel(dbfs, block.at);
  }

  function ensureCapture() {
    capture =
      capture ||
      deps.makeCapture({
        onBlock,
        onTrack: (e) => TRACK[e] && signal(TRACK[e]),
        onContext: (s) => CONTEXT[s] && signal(CONTEXT[s], { state: s }),
        onDevice: () => signal(S.DEVICE_CHANGED),
      });
    return capture;
  }

  return {
    /** Load the model (once) and build the pipeline for this session. */
    async prepare(sessionId) {
      await ensureModel();
      ensurePipeline(sessionId);
      clips = clips || deps.makeClipRecorder?.({ sessionId, isDisabled: clipsDisabled }) || null;
      await clips?.init();
      return meta;
    },
    openCapture: () => ensureCapture().open(),
    recoverCapture: () => ensureCapture().recover(),
    async stopCapture() {
      await capture?.close();
    },
    flushDetection(at, opts) {
      pipeline?.flush(at, opts);
      clips?.flush();
    },
    flushClips: () => clips?.flush(),
    lastBlockAt: () => pipeline?.lastBlockAt() ?? null,
    stats: () => ({
      pipeline: pipeline?.stats(),
      worker: classifier?.stats?.(),
      capture: capture?.stats?.(),
    }),
    async releaseAll() {
      const c = capture;
      capture = null;
      try {
        await c?.close();
      } finally {
        c?.dispose?.();
        const k = clips;
        clips = null;
        await k?.dispose().catch((e) => log?.warn("clips", e.message));
        classifier?.terminate();
        classifier = null;
        pipeline = null;
        meta = null;
      }
    },
  };
}
