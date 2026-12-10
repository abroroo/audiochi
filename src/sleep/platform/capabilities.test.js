/** @jest-environment node */
import { detectCapabilities, REQUIRED } from "./capabilities";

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
