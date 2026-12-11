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

/** Display modes an installed web app runs in (D34). */
export const APP_MODES = Object.freeze([
  "standalone",
  "fullscreen",
  "minimal-ui",
  "window-controls-overlay",
]);
const INSTALLED_KEY = "audiochi-sleep-installed";

/** @returns {string} the matching display-mode, or "browser" */
export function displayMode(g = globalThis) {
  return APP_MODES.find((m) => g.matchMedia?.(`(display-mode: ${m})`)?.matches) || "browser";
}

/** sessionStorage can throw on access (blocked storage). */
function session(g) {
  try {
    return g.sessionStorage || null;
  } catch {
    return null;
  }
}

/**
 * Is this page the installed app (D34)? Any of: an app display-mode, iOS navigator.standalone,
 * an Android TWA referrer, or the manifest start URL's ?src=pwa. Once seen it is remembered in
 * sessionStorage, so moving between pages (which drops ?src=pwa) keeps the answer.
 * @param {any} [g] host global
 */
export function isInstalled(g = globalThis) {
  const nav = g.navigator || {};
  const hit =
    displayMode(g) !== "browser" ||
    nav.standalone === true ||
    String(g.document?.referrer || "").startsWith("android-app://") ||
    new URLSearchParams(g.location?.search || "").get("src") === "pwa";
  const store = session(g);
  try {
    if (hit) store?.setItem(INSTALLED_KEY, "1");
    return hit || store?.getItem(INSTALLED_KEY) === "1";
  } catch {
    return hit;
  }
}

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
    standalone: isInstalled(g),
  };
  return { has, missing: REQUIRED.filter((k) => !has[k]) };
}
