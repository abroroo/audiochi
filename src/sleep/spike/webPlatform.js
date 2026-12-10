// Browser adapters for the spike controller. The only file here that reaches for globals
// (navigator, window, document, AudioContext, AudioWorkletNode).
import { WORKLET_NAME, WORKLET_URL } from "./constants";
import { startSilentAudio, startVideoKeepAwake } from "./hacks";

/** Raw mic: the browser's speech processing would hide quiet night sounds. */
export const MIC_CONSTRAINTS = Object.freeze({
  audio: {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    channelCount: 1,
  },
  video: false,
});

/**
 * @returns {(ctx: AudioContext, stream: MediaStream,
 *   onMsg: (m: { rms: number, peak: number, n: number }) => void)
 *   => Promise<{ disconnect(): void }>} connects mic → RMS worklet, loading it once per context
 */
export function makeConnectWorklet() {
  const loaded = new WeakSet();
  return async (ctx, stream, onMsg) => {
    if (!loaded.has(ctx)) {
      await ctx.audioWorklet.addModule(WORKLET_URL);
      loaded.add(ctx);
    }
    return connect(ctx, stream, onMsg);
  };
}

/** @param {AudioContext} ctx @param {MediaStream} stream @param {(m: any) => void} onMsg */
function connect(ctx, stream, onMsg) {
  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, WORKLET_NAME, { numberOfOutputs: 1 });
  const sink = ctx.createGain();
  sink.gain.value = 0; // keeps the graph pulled on browsers that skip unconnected nodes
  node.port.onmessage = (e) => onMsg(e.data);
  source.connect(node).connect(sink).connect(ctx.destination);
  return {
    disconnect() {
      node.port.onmessage = null;
      source.disconnect();
      node.disconnect();
      sink.disconnect();
    },
  };
}

/** @returns {object} platform deps for createSpikeController */
export function createWebPlatform() {
  const nav = /** @type {any} */ (navigator);
  const Ctx = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
  return {
    openMic: () => nav.mediaDevices.getUserMedia(MIC_CONSTRAINTS),
    createContext: () => new Ctx({ latencyHint: "playback" }),
    connectWorklet: makeConnectWorklet(),
    requestWakeLock: nav.wakeLock ? () => nav.wakeLock.request("screen") : null,
    getBattery: typeof nav.getBattery === "function" ? () => nav.getBattery() : null,
    doc: document,
    win: window,
    mediaDevices: nav.mediaDevices ?? null,
    ua: nav.userAgent,
    hacks: {
      silentAudioHack: () => startSilentAudio(document),
      videoKeepAwake: () => startVideoKeepAwake(document),
    },
  };
}

/** @returns {{ mic: boolean, worklet: boolean, wakeLock: boolean, battery: boolean,
 *   share: boolean, standalone: boolean }} what this browser offers */
export function detectSupport() {
  const nav = /** @type {any} */ (navigator);
  return {
    mic: Boolean(nav.mediaDevices?.getUserMedia),
    worklet: typeof AudioWorkletNode === "function",
    wakeLock: "wakeLock" in nav,
    battery: typeof nav.getBattery === "function",
    share: typeof nav.share === "function",
    standalone:
      window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true,
  };
}
