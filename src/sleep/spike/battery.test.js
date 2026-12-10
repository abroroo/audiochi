import { createBatteryReader } from "./battery";

describe("createBatteryReader", () => {
  it("returns null without the Battery Status API", async () => {
    expect(await createBatteryReader({ getBattery: null }).read()).toBeNull();
  });

  it("reads level and charging and logs changes until disposed", async () => {
    const b = Object.assign(new EventTarget(), { level: 0.5, charging: true });
    const getBattery = jest.fn(async () => b);
    const onEvent = jest.fn();
    const reader = createBatteryReader({ getBattery, onEvent });
    expect(await reader.read()).toEqual({ level: 0.5, charging: true });
    b.charging = false;
    b.dispatchEvent(new Event("chargingchange"));
    expect(onEvent).toHaveBeenCalledWith("battery/change", { level: 0.5, charging: false });
    await reader.read();
    expect(getBattery).toHaveBeenCalledTimes(1);
    reader.dispose();
    b.dispatchEvent(new Event("levelchange"));
    expect(onEvent).toHaveBeenCalledTimes(1);
  });

  it("treats a rejected getBattery as unavailable", async () => {
    const reader = createBatteryReader({ getBattery: () => Promise.reject(new Error("no")) });
    expect(await reader.read()).toBeNull();
  });
});
