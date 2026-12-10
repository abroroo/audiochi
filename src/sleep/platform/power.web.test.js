/** @jest-environment node */
import { createWebPower } from "./power.web";

describe("web power", () => {
  it("reads the battery and subscribes to changes", async () => {
    const l = {};
    const battery = {
      charging: false,
      level: 0.42,
      addEventListener: (t, h) => (l[t] = h),
      removeEventListener: (t) => delete l[t],
    };
    const power = createWebPower({ nav: { getBattery: async () => battery } });
    expect(await power.charging()).toBe(false);
    expect(await power.level()).toBe(0.42);
    const fn = jest.fn();
    const off = power.onChange(fn);
    await Promise.resolve();
    l.levelchange();
    expect(fn).toHaveBeenCalled();
    off();
    expect(l).toEqual({});
  });

  it("returns null without the Battery API", async () => {
    const power = createWebPower({ nav: {} });
    expect(await power.charging()).toBeNull();
    expect(await power.level()).toBeNull();
    power.onChange(() => {})();
  });
});
