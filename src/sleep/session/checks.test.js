/** @jest-environment node */
import { runChecks } from "./checks";

const platform = (over = {}) => ({
  capabilities: { has: { wakeLock: true, standalone: true }, missing: [] },
  micPermission: async () => "granted",
  power: { charging: async () => true },
  singleInstance: { busy: async () => false },
  ...over,
});

describe("checks", () => {
  it("passes with no warnings on a good setup", async () => {
    expect(await runChecks({ platform: platform() })).toEqual({ ok: true, warnings: [] });
  });

  it("fails on missing capabilities or a denied microphone", async () => {
    const caps = { has: {}, missing: ["audioWorklet"] };
    expect(await runChecks({ platform: platform({ capabilities: caps }) })).toEqual({
      ok: false,
      code: "unsupported",
    });
    const denied = platform({ micPermission: async () => "denied" });
    expect(await runChecks({ platform: denied })).toEqual({ ok: false, code: "permissionDenied" });
  });

  it("warns about wake lock, charging, another tab and not being installed", async () => {
    const p = platform({
      capabilities: { has: { wakeLock: false, standalone: false }, missing: [] },
      power: { charging: async () => false },
      singleInstance: { busy: async () => true },
      micPermission: async () => {
        throw new Error("no permissions API");
      },
    });
    expect((await runChecks({ platform: p })).warnings).toEqual([
      "noWakeLock",
      "notCharging",
      "otherTab",
      "notInstalled",
    ]);
  });
});
