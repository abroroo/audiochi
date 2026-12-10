/**
 * Builds and tears down the capture graph: AudioContext → MediaStreamSource → "sleep-capture"
 * worklet → zero-gain sink (some browsers only pull nodes connected to the destination).
 * The device sample rate is re-read on every build and handed to the worklet.
 */
import { ERROR_CODES, toSleepError } from "../core/errors";
import { blockSamplesOf } from "./messages";

/**
 * @typedef {{ ctx: any, deviceRate: number, state(): string, resume(): Promise<void>,
 *   returnBuffer(buf: ArrayBuffer): void, teardown(): Promise<void> }} Graph
 */

/**
 * @param {{ stream: any, config: any, AudioContextImpl: any, AudioWorkletNodeImpl: any,
 *   onMessage: (data: any) => void, onContextState: (state: string) => void }} deps
 * @returns {Promise<Graph>}
 */
export async function buildGraph(deps) {
  const { stream, config, AudioContextImpl, AudioWorkletNodeImpl, onMessage, onContextState } =
    deps;
  let ctx;
  try {
    ctx = new AudioContextImpl({ latencyHint: "playback" });
    await ctx.audioWorklet.addModule(config.capture.workletUrl);
    const deviceRate = ctx.sampleRate;
    const source = ctx.createMediaStreamSource(stream);
    const node = new AudioWorkletNodeImpl(ctx, "sleep-capture", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      processorOptions: {
        deviceRate,
        modelRate: config.capture.modelRate,
        blockSamples: blockSamplesOf(config),
      },
    });
    const sink = ctx.createGain();
    sink.gain.value = 0;
    source.connect(node);
    node.connect(sink);
    sink.connect(ctx.destination);
    node.port.onmessage = (e) => onMessage(e.data);
    ctx.onstatechange = () => onContextState(ctx.state);
    if (ctx.state !== "running") await ctx.resume();

    let closed = false;
    return {
      ctx,
      deviceRate,
      state: () => ctx.state,
      resume: () => ctx.resume(),
      returnBuffer(buf) {
        if (!closed && buf && buf.byteLength)
          node.port.postMessage({ type: "return", buffer: buf }, [buf]);
      },
      async teardown() {
        if (closed) return;
        closed = true;
        ctx.onstatechange = null;
        node.port.onmessage = null;
        try {
          node.port.postMessage({ type: "stop" });
          source.disconnect();
          node.disconnect();
          sink.disconnect();
        } finally {
          if (ctx.state !== "closed") await ctx.close();
        }
      },
    };
  } catch (err) {
    if (ctx && ctx.state !== "closed") await ctx.close().catch(() => {});
    throw toSleepError(err, ERROR_CODES.CAPTURE_FAILED);
  }
}
