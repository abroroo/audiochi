/** @jest-environment jsdom */
import { createWebPlatform } from "./index";
import { makeConfig } from "../core/config";
import { createFakeClock } from "../core/clock";

describe("createWebPlatform", () => {
  it("assembles adapters and reports info and permission", async () => {
    const p = createWebPlatform({ config: makeConfig(), clock: createFakeClock(), g: window });
    expect(p.capabilities.missing).toEqual(
      expect.arrayContaining(["getUserMedia", "audioWorklet"]),
    );
    expect(p.info()).toMatchObject({ standalone: false, timeZone: expect.any(String) });
    expect(await p.micPermission()).toBe("unknown");
    expect(typeof p.captureSource.open).toBe("function");
    expect(await p.power.charging()).toBeNull();
  });
});
