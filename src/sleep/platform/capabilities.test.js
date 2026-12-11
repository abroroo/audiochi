/** @jest-environment node */
import { detectCapabilities, displayMode, isInstalled, REQUIRED } from "./capabilities";

describe("capabilities", () => {
  it("lists missing required features", () => {
    expect(detectCapabilities({ navigator: {} }).missing).toEqual(REQUIRED);
  });

  it("detects a capable browser", () => {
    const g = {
      navigator: {
        mediaDevices: { getUserMedia() {} },
        wakeLock: {},
        locks: { request() {} },
        storage: { getDirectory() {} },
        getBattery() {},
        permissions: { query() {} },
      },
      AudioWorkletNode: function () {},
      Worker: function () {},
      WebAssembly: {},
      indexedDB: {},
      BroadcastChannel: function () {},
      matchMedia: () => ({ matches: true }),
    };
    const caps = detectCapabilities(g);
    expect(caps.missing).toEqual([]);
    expect(Object.values(caps.has).every(Boolean)).toBe(true);
  });
});

describe("installed app detection (D34)", () => {
  const store = () => {
    const m = new Map();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  };
  const g = (o = {}) => ({
    navigator: o.navigator || {},
    matchMedia: (q) => ({ matches: q === `(display-mode: ${o.mode})` }),
    document: { referrer: o.referrer || "" },
    location: { search: o.search || "" },
    sessionStorage: o.session || store(),
  });

  it("any app display-mode counts", () => {
    for (const mode of ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"]) {
      expect(displayMode(g({ mode }))).toBe(mode);
      expect(isInstalled(g({ mode }))).toBe(true);
    }
    expect(displayMode(g())).toBe("browser");
    expect(isInstalled(g())).toBe(false);
  });

  it("iOS navigator.standalone, an Android app referrer, or ?src=pwa", () => {
    expect(isInstalled(g({ navigator: { standalone: true } }))).toBe(true);
    expect(isInstalled(g({ navigator: { standalone: false } }))).toBe(false);
    expect(isInstalled(g({ referrer: "android-app://com.example/" }))).toBe(true);
    expect(isInstalled(g({ search: "?src=pwa" }))).toBe(true);
    expect(isInstalled(g({ search: "?src=web" }))).toBe(false);
  });

  it("remembered for this session, so later pages without ?src=pwa still count", () => {
    const session = store();
    expect(isInstalled(g({ search: "?src=pwa", session }))).toBe(true);
    expect(isInstalled(g({ session }))).toBe(true);
    expect(detectCapabilities(g({ session })).has.standalone).toBe(true);
  });

  it("blocked sessionStorage never throws", () => {
    const broken = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(isInstalled(g({ session: broken }))).toBe(false);
    expect(isInstalled(g({ session: broken, mode: "standalone" }))).toBe(true);
  });
});
