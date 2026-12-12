/**
 * Picks the web adapters once, at startup, and hands them down. No other engine module checks
 * the platform. A Capacitor build would replace captureSource and keepAwake here, nothing else.
 */
import { detectCapabilities, displayMode } from "./capabilities";
import { createWebCaptureSource } from "./captureSource.web";
import { createWebKeepAwake } from "./keepAwake.web";
import { createWebPower } from "./power.web";
import { createWebLifecycle } from "./lifecycle.web";
import { createSingleInstance } from "./singleInstance";
import { createWebPersistence } from "./persistence.web";
import { createSwUpdater } from "./serviceWorker.web";
import { createInstallPrompt, createMicRequest, iosVersion, osFromUa } from "./install.web";
import { createDeliver, createMarker, createObjectUrls, createShareFiles } from "./files.web";
import { createCardMaker } from "./cardVideo.web";
import { createRecorder } from "./recorder.web";
import { createWrappedMaker } from "./wrappedVideo.web";
import { createClipAudio } from "./clipAudio.web";
import { drawSlide } from "./slideDraw.web";
import { drawHeatmap, heatmapCanvas } from "./heatmap.web";

/** localStorage can throw on access (Safari private mode, blocked storage). */
function safeLocalStorage(g) {
  try {
    return g.localStorage || null;
  } catch {
    return null;
  }
}

/**
 * @param {{ config: any, clock: any, g?: any }} deps  g = host global (window)
 */
export function createWebPlatform({ config, clock, g = globalThis }) {
  const nav = g.navigator;
  const capabilities = detectCapabilities(g);
  const recorder = createRecorder({ g });
  const fileDeps = {
    nav,
    doc: g.document,
    URLImpl: g.URL,
    FileImpl: g.File,
    setTimeout: (fn, ms) => g.setTimeout(fn, ms),
  };
  return {
    capabilities,
    info: () => ({
      ua: nav.userAgent,
      standalone: capabilities.has.standalone,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }),
    async micPermission() {
      if (!capabilities.has.permissions) return "unknown";
      const status = await nav.permissions.query({ name: "microphone" });
      return status.state;
    },
    os: () => osFromUa(nav.userAgent, nav.maxTouchPoints),
    /** Why the app thinks it is installed or not (Settings › About, D34). */
    installInfo: () => ({
      installed: capabilities.has.standalone,
      displayMode: displayMode(g),
      navStandalone: nav.standalone === undefined ? null : !!nav.standalone,
      ios: iosVersion(nav.userAgent, nav.maxTouchPoints),
    }),
    install: createInstallPrompt({ win: g }),
    requestMic: createMicRequest({ mediaDevices: nav.mediaDevices }),
    captureSource: createWebCaptureSource({ mediaDevices: nav.mediaDevices }),
    keepAwake: createWebKeepAwake({ nav }),
    power: createWebPower({ nav }),
    lifecycle: createWebLifecycle({ doc: g.document, win: g }),
    singleInstance: createSingleInstance({
      name: config.session.lockName,
      locks: capabilities.has.locks ? nav.locks : null,
      BroadcastChannelImpl: capabilities.has.broadcastChannel ? g.BroadcastChannel : null,
      clock,
    }),
    audio: {
      AudioContextImpl: g.AudioContext || g.webkitAudioContext,
      AudioWorkletNodeImpl: g.AudioWorkletNode,
    },
    fetchImpl: (url, init) => g.fetch(url, init),
    persistence: createWebPersistence({ nav }),
    marker: createMarker({ storage: safeLocalStorage(g) }),
    objectUrl: createObjectUrls({ URLImpl: g.URL }),
    deliver: createDeliver(fileDeps),
    shareFiles: createShareFiles(fileDeps),
    card: createCardMaker({ g, recorder }),
    wrapped: createWrappedMaker({ g, recorder }),
    clipAudio: createClipAudio({ g }),
    /** Draws a wrapped slide for the story player (the video uses the same function). */
    drawSlide,
    /** Night landscape (D38): three.js loads only when this is called (report, wrapped). */
    landscape: () => import("./landscape.web"),
    drawHeatmap,
    heatmapCanvas: (grid, size) => heatmapCanvas(grid, { ...size, g }),
    indexedDB: { factory: g.indexedDB, KeyRange: g.IDBKeyRange },
    /** Path of the page, to register the service worker only on /sleep routes. */
    path: () => g.location?.pathname || "",
    /** @param {{ isBusy: () => boolean, onUpdated?: () => void, log?: any }} opts */
    serviceWorker: (opts) =>
      createSwUpdater({
        container: nav.serviceWorker || null,
        url: config.sw.url,
        scope: config.sw.scope,
        resourceUrls: () =>
          (g.performance?.getEntriesByType?.("resource") || [])
            .map((e) => e.name)
            .concat(g.location?.href || []),
        ...opts,
      }),
  };
}
