/**
 * Live capture: one object owning the mic stream and the capture graph for a session. It turns
 * worklet messages into stamped blocks and reports raw track/context changes; the supervisor
 * decides what they mean. Built from injected browser constructors so it is testable.
 */
import { buildGraph } from "./graph";
import { createBlockReader } from "./messages";

/**
 * @typedef {{ open(): Promise<{ deviceRate: number }>, recover(): Promise<{ deviceRate: number }>,
 *   close(): Promise<void>, stats(): object }} Capture
 */

/**
 * @param {{ config: any, clock: any, captureSource: any, AudioContextImpl: any,
 *   AudioWorkletNodeImpl: any, onBlock: (block: import("./messages").Block) => void,
 *   onTrack: (e: "mute"|"unmute"|"ended") => void, onContext: (state: string) => void,
 *   onDevice: () => void, log?: any }} deps
 * @returns {Capture}
 */
export function createCapture(deps) {
  const { config, clock, captureSource, onBlock, log } = deps;
  const reader = createBlockReader({ config, clock });
  let stream = null;
  let graph = null;
  let trackState = "live"; // "live" | "muted" | "ended"
  const offTrack = captureSource.onTrackEvent((e) => {
    trackState = e === "unmute" ? "live" : e === "mute" ? "muted" : "ended";
    deps.onTrack(e);
  });
  const offDevice = captureSource.onDeviceChange(() => deps.onDevice());

  function onMessage(data) {
    let block;
    try {
      block = reader.read(data);
    } catch (err) {
      log?.warn("capture", err.message);
      return;
    }
    try {
      onBlock(block);
    } finally {
      graph?.returnBuffer(block.pcm.buffer);
    }
  }

  async function openStream() {
    captureSource.close();
    const opened = await captureSource.open(config.capture.constraints);
    stream = opened.stream;
    trackState = "live";
  }

  async function build() {
    if (graph) await graph.teardown().catch((e) => log?.warn("capture", `teardown: ${e.message}`));
    graph = null;
    reader.reset();
    graph = await buildGraph({
      stream,
      config,
      AudioContextImpl: deps.AudioContextImpl,
      AudioWorkletNodeImpl: deps.AudioWorkletNodeImpl,
      onMessage,
      onContextState: (s) => deps.onContext(s),
    });
    log?.info("capture", `graph built at ${graph.deviceRate} Hz`);
    return { deviceRate: graph.deviceRate };
  }

  return {
    async open() {
      await openStream();
      return build();
    },
    /** Resume the context; reopen the mic when the track ended or is still muted; rebuild. */
    async recover() {
      if (graph && graph.state() !== "running") await graph.resume().catch(() => {});
      if (!stream || trackState !== "live") await openStream();
      return build();
    },
    async close() {
      const g = graph;
      graph = null;
      try {
        if (g) await g.teardown();
      } finally {
        captureSource.close();
        stream = null;
      }
    },
    dispose() {
      offTrack();
      offDevice();
    },
    stats: () => ({ ...reader.stats(), trackState }),
  };
}
