/**
 * Feature detection, done once at startup. `missing` lists required features the browser lacks
 * (the start screen shows "unsupported"); everything else only changes warnings or fallbacks.
 */

export const REQUIRED = Object.freeze([
  "getUserMedia",
  "audioWorklet",
  "worker",
  "wasm",
  "indexedDB",
]);

/**
 * @param {any} [g] host global
 * @returns {{ has: Record<string, boolean>, missing: string[] }}
 */
export function detectCapabilities(g = globalThis) {
  const nav = g.navigator || {};
  const has = {
    getUserMedia: typeof nav.mediaDevices?.getUserMedia === "function",
    audioWorklet: typeof g.AudioWorkletNode === "function",
    worker: typeof g.Worker === "function",
    wasm: typeof g.WebAssembly === "object",
    indexedDB: !!g.indexedDB,
    opfs: typeof nav.storage?.getDirectory === "function",
    wakeLock: !!nav.wakeLock,
    locks: typeof nav.locks?.request === "function",
    broadcastChannel: typeof g.BroadcastChannel === "function",
    battery: typeof nav.getBattery === "function",
    permissions: typeof nav.permissions?.query === "function",
    standalone: !!(g.matchMedia?.("(display-mode: standalone)")?.matches || nav.standalone),
  };
  return { has, missing: REQUIRED.filter((k) => !has[k]) };
}
