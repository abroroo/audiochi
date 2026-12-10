/** @jest-environment node */
import { createRepos } from "./index";
import { createMemoryRecordStore } from "../memoryStore";
import { createFakeClock } from "../../core/clock";
import { createBus } from "../../core/bus";
import { makeConfig } from "../../core/config";
import { EVENTS } from "../../core/events";
import { ERROR_CODES } from "../../core/errors";

function setup(overrides = {}) {
  const clock = createFakeClock({ now: 1000 });
  const bus = createBus();
  const recordStore = createMemoryRecordStore();
  const log = { warn: jest.fn(), error: jest.fn() };
  const config = makeConfig(overrides);
  const repos = createRepos({ recordStore, clock, config, bus, log });
  return { repos, bus, recordStore, log, clock };
}
const session = (id, start, status = "recording") => ({
  id,
  start,
  end: null,
  status,
  nightOf: "2026-12-10",
});

describe("repos", () => {
  it("sessions: create, update, status and night queries", async () => {
    const { repos } = setup();
    await repos.sessions.create(session("s1", 1));
    await repos.sessions.create(session("s2", 2, "closed"));
    expect(await repos.sessions.update("s1", { lastHeartbeatAt: 5 })).toMatchObject({
      lastHeartbeatAt: 5,
    });
    expect((await repos.sessions.withStatus(["arming", "recording"])).map((s) => s.id)).toEqual([
      "s1",
    ]);
    expect((await repos.sessions.byNight("2026-12-10")).length).toBe(2);
    expect((await repos.sessions.list()).map((s) => s.id)).toEqual(["s2", "s1"]);
    await expect(repos.sessions.update("zz", {})).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    });
  });

  it("retries an immediate write once", async () => {
    const { repos, recordStore } = setup();
    let n = 0;
    recordStore.setFault(() => (n++ === 0 ? "UnknownError" : null));
    await repos.gaps.put({ id: "g", sessionId: "s1", start: 1, end: null, cause: "muted" });
    expect(await repos.gaps.open("s1")).toHaveLength(1);
  });

  it("persists bus output in batches; reads flush first; patches reach written records", async () => {
    const { repos, bus } = setup();
    const detach = repos.attach();
    bus.emit(EVENTS.EVENT_CLOSED, { id: "e1", sessionId: "s1", start: 5, end: 6, cls: "snore" });
    bus.emit(EVENTS.EPISODE_UPDATED, { id: "p1", sessionId: "s1", start: 5, events: 1 });
    bus.emit(EVENTS.EPISODE_UPDATED, { id: "p1", sessionId: "s1", start: 5, events: 2 });
    bus.emit(EVENTS.MINUTE_CLOSED, { sessionId: "s1", t: 0, coveredSec: 60 });
    expect(await repos.events.bySession("s1")).toHaveLength(1);
    expect(await repos.episodes.bySession("s1")).toEqual([expect.objectContaining({ events: 2 })]);
    expect(await repos.minutes.bySession("s1")).toHaveLength(1);
    await repos.events.patch("e1", { clipId: "c1" });
    expect((await repos.events.bySession("s1"))[0].clipId).toBe("c1");
    detach();
    repos.dispose();
  });

  it("publishes store/error for failed batches with the DOM error name", async () => {
    const { repos, bus, recordStore } = setup();
    const errors = [];
    bus.on(EVENTS.STORE_ERROR, (e) => errors.push(e));
    recordStore.setFault(() => "QuotaExceededError");
    repos.minutes.add({ sessionId: "s1", t: 0 });
    await repos.flush();
    expect(errors).toEqual([{ op: "batch", store: "minutes", error: "QuotaExceededError" }]);
  });

  it("skips corrupt records with a diagnostics entry", async () => {
    const { repos, recordStore, log } = setup();
    await recordStore.put("gaps", { id: "bad", sessionId: "s1", start: "x" });
    await recordStore.put("gaps", { id: "ok", sessionId: "s1", start: 1, end: 2, cause: "muted" });
    expect((await repos.gaps.bySession("s1")).map((g) => g.id)).toEqual(["ok"]);
    expect(log.warn).toHaveBeenCalled();
  });

  it("logs: level filter, time-ordered keys, trim to capacity", async () => {
    const { repos } = setup({ store: { logCapacity: 10 } });
    for (let i = 0; i < 15; i++)
      repos.logs.add("s1", { seq: i, at: 100 + i, level: "info", where: "w", message: `m${i}` });
    repos.logs.add("s1", { seq: 99, at: 200, level: "debug", where: "w", message: "dbg" });
    repos.logs.add(null, { seq: 98, at: 200, level: "error", where: "w", message: "none" });
    expect(await repos.logs.bySession("s1")).toHaveLength(15);
    expect(await repos.logs.trim("s1")).toBe(5);
    const left = await repos.logs.bySession("s1");
    expect(left.map((l) => l.message)).toEqual([...Array(10)].map((_, i) => `m${i + 5}`));
  });

  it("clips: expiry query skips starred; settings round-trip", async () => {
    const { repos } = setup();
    await repos.clips.put({ id: "c1", sessionId: "s", start: 1, expiresAt: 10, starred: false });
    await repos.clips.put({ id: "c2", sessionId: "s", start: 2, expiresAt: 10, starred: true });
    await repos.clips.put({ id: "c3", sessionId: "s", start: 3, expiresAt: 99, starred: false });
    expect((await repos.clips.expired(50)).map((c) => c.id)).toEqual(["c1"]);
    await repos.settings.set("persisted", true);
    expect(await repos.settings.get("persisted")).toBe(true);
    expect(await repos.settings.get("nope")).toBeUndefined();
  });

  it("snapshot reads every record of every session", async () => {
    const { repos } = setup();
    await repos.sessions.create(session("s1", 1));
    repos.events.add({ id: "e1", sessionId: "s1", start: 5, end: 6, cls: "snore" });
    const snap = await repos.snapshot();
    expect(snap.sessions).toHaveLength(1);
    expect(snap.events).toHaveLength(1);
  });
});
