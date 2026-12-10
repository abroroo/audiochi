/** @jest-environment node */
import { makeConfig } from "../core/config";
import { STATES } from "../session/names";
import { banners, checklist, homeView } from "./home";
import { announce, burnInOffset, nightView } from "./night";
import { afterPermission, firstStep, nextStep, prevStep, progress, STEPS } from "./onboarding";
import { confirmsDelete, importError, importText, retentionOptions, storageRows } from "./settings";
import { warningCopy, failureCopy } from "./copy";

const config = makeConfig();
const st = (name, extra = {}) => ({ name, since: 0, warnings: [], failure: null, ...extra });
const done = { status: "done", offer: null };
const w = (...codes) => codes.map((code) => ({ code }));

describe("home view", () => {
  it("shows every home state from the supervisor state", () => {
    expect(homeView({ launch: { status: "pending" }, st: st("idle") }).screen).toBe("loading");
    expect(homeView({ launch: done, st: st("idle") }).mode).toBe("idle");
    expect(homeView({ launch: done, st: st("stopped") }).mode).toBe("idle");
    const checking = homeView({ launch: done, st: st("checking") });
    expect(checking.checklist.every((c) => c.status === "pending")).toBe(true);
    const ready = homeView({
      launch: done,
      st: st("ready", { warnings: w("notCharging", "noWakeLock") }),
    });
    expect(ready.mode).toBe("ready");
    expect(ready.checklist.find((c) => c.key === "power")).toMatchObject({ status: "warn" });
    expect(ready.checklist.find((c) => c.key === "mic").status).toBe("ok");
    expect(ready.checklist.find((c) => c.key === "power").note).toMatch(/Plug in the phone/);
    expect(ready.warnings).toEqual([]); // the checklist already shows them
    const info = homeView({
      launch: done,
      st: st("ready", { warnings: w("notInstalled", "hidden") }),
    });
    expect(info.checklist.find((c) => c.key === "install").status).toBe("info");
    expect(info.warnings.map((x) => x.code)).toEqual(["hidden"]);
    const other = homeView({ launch: done, st: st("ready", { warnings: w("otherTab") }) });
    expect(other.mode).toBe("otherTab");
    const failed = homeView({ launch: done, st: st("failed", { failure: "permissionDenied" }) });
    expect(failed.failure.title).toBe("Microphone is blocked");
    expect(homeView({ launch: { status: "error" }, st: st("idle") }).mode).toBe("failed");
    for (const name of [STATES.ARMING, STATES.RECORDING, STATES.STOPPING]) {
      expect(homeView({ launch: done, st: st(name) }).screen).toBe("night");
    }
  });

  it("offers to continue a killed night until dismissed", () => {
    const launch = {
      status: "done",
      offer: { sessionId: "s", stoppedAt: Date.UTC(2026, 11, 11, 2, 12), nightOf: "2026-12-10" },
    };
    const v = homeView({ launch, st: st("idle"), tz: "Europe/Berlin" });
    expect(v.mode).toBe("resumeOffer");
    expect(v.offer.text).toBe("Recording stopped at 03:12. Continue last night?");
    expect(homeView({ launch, st: st("idle"), offerDismissed: true }).mode).toBe("idle");
  });

  it("builds global banners and a plain checklist", () => {
    const b = banners({
      historyCleared: true,
      updatePending: true,
      codes: ["storageFull", "storageUpdated"],
    });
    expect(b.map((x) => x.id)).toEqual([
      "storageUpdated",
      "historyCleared",
      "storageFull",
      "update",
    ]);
    expect(checklist("ready", ["storageNoClips"]).find((c) => c.key === "storage").note).toMatch(
      /clips off/,
    );
    expect(warningCopy("weird")).toMatchObject({ code: "weird", text: "weird" });
    expect(failureCopy("x").action).toBe("retry");
  });
});

describe("night view", () => {
  const now = Date.UTC(2026, 11, 11, 2, 12);
  const at = (name, extra) =>
    nightView({
      st: st(name, { sessionStart: now - 3 * 3600000, since: now - 120000, ...extra }),
      now,
      tz: "Europe/Berlin",
      config,
    });

  it("shows status, times and the right buttons in every state", () => {
    expect(at("recording")).toMatchObject({
      status: "Recording",
      elapsed: "3:00:00",
      clock: "03:12",
      canPause: true,
      canStop: true,
    });
    expect(at("arming", { since: now - 1000 }).status).toBe("Starting…");
    expect(at("arming", { since: now - 10000 }).status).toMatch(/loading the sound model/);
    expect(at("paused")).toMatchObject({
      status: "Paused · 2 min",
      canResume: true,
      canPause: false,
    });
    expect(at("interrupted")).toMatchObject({
      tone: "amber",
      tapToResume: true,
      status: "Microphone interrupted · retrying (03:10)",
    });
    expect(at("recovering").tone).toBe("amber");
    expect(at("paused", { since: now + 800 }).status).toBe("Paused · 0 min");
    expect(at("stopping")).toMatchObject({ status: "Saving…", canStop: false });
  });

  it("lists tonight's warnings once each, never the checklist ones", () => {
    const v = at("recording", {
      warnings: w("notCharging", "notCharging", "wakeLockLost", "notInstalled"),
    });
    expect(v.warnings.map((x) => x.code)).toEqual(["notCharging", "wakeLockLost"]);
    expect(v.warnings[1].action).toBe("wake");
  });

  it("shifts text every few minutes within the configured pixels", () => {
    const seen = new Set();
    for (let i = 0; i < 8; i++) {
      const o = burnInOffset(i * 5 * 60000, config.ui);
      expect(Math.abs(o.x)).toBeLessThanOrEqual(config.ui.shiftPx);
      seen.add(`${o.x},${o.y}`);
    }
    expect(seen.size).toBe(8);
    expect(burnInOffset(60000, config.ui)).toEqual(burnInOffset(0, config.ui));
  });

  it("announces state changes politely", () => {
    expect(announce("recording", "interrupted")).toMatch(/interrupted/);
    expect(announce("recovering", "recording")).toBe("Recording again.");
    expect(announce("recording", "recording")).toBeNull();
  });
});

describe("onboarding flow", () => {
  it("starts at install in a tab, at about when installed, or stops when unsupported", () => {
    expect(firstStep({ missing: [], standalone: false })).toBe("install");
    expect(firstStep({ missing: [], standalone: true })).toBe("about");
    expect(firstStep({ missing: ["wasm"], standalone: true })).toBe("unsupported");
    expect(STEPS.map(nextStep)).toEqual(["about", "consent", "permission", "placement", "done"]);
    expect(prevStep("about")).toBe("install");
    expect(prevStep("install")).toBeNull();
    expect(prevStep("permissionDenied")).toBe("permission");
    expect(afterPermission("granted")).toBe("placement");
    expect(afterPermission("permissionDenied")).toBe("permissionDenied");
    expect(afterPermission("noInput")).toBe("permissionError");
    expect(progress("consent", true)).toEqual({ index: 2, total: 4 });
    expect(progress("permissionDenied", false)).toEqual({ index: 4, total: 5 });
  });
});

describe("settings view", () => {
  it("describes storage, confirms deletes, reports imports", () => {
    const rows = storageRows({
      usageMb: 12.3,
      quotaMb: 2048,
      persisted: false,
      clipCount: 4,
      clipMb: 1.2,
      nights: 3,
    });
    expect(rows.map((r) => r.value)).toEqual([
      "12.3 MB of 2.0 GB",
      "4 · 1.2 MB",
      "3",
      expect.stringMatching(/may clear/),
    ]);
    expect(
      storageRows({ usageMb: null, persisted: null, clipCount: 0, clipMb: 0, nights: 0 })[0].value,
    ).toBe("unknown");
    expect(confirmsDelete(" Delete ")).toBe(true);
    expect(confirmsDelete("del")).toBe(false);
    expect(importText({ imported: 900, skipped: 3, invalid: 0, nights: 2 })).toBe(
      "Imported 2 nights (900 records), 3 already here.",
    );
    expect(importError({ code: "importTooNew" })).toMatch(/update the app/);
    expect(retentionOptions(45)).toEqual([7, 14, 30, 45, 60, 90]);
  });
});
