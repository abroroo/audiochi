/** @jest-environment node */
import { createBatcher } from "./batcher";
import { createMemoryRecordStore } from "./memoryStore";
import { createFakeClock, flushMicrotasks } from "../core/clock";
import { makeConfig } from "../core/config";

const keyPaths = { events: "id", minutes: ["sessionId", "t"] };

function setup(overrides = {}) {
  const clock = createFakeClock();
  const config = makeConfig({ store: { batchMs: 1000, batchMax: 3, maxQueue: 4, ...overrides } });
  const recordStore = createMemoryRecordStore();
  const onError = jest.fn();
  const onRecovered = jest.fn();
  const log = { warn: jest.fn(), error: jest.fn() };
  const b = createBatcher({ recordStore, clock, config, keyPaths, onError, onRecovered, log });
  return { b, clock, recordStore, onError, onRecovered, log };
}
const ev = (id, v = 0) => ({ id, sessionId: "s", start: 1, end: 2, cls: "snore", v });

describe("batcher", () => {
  it("writes after batchMs in one transaction and coalesces repeated keys", async () => {
    const { b, clock, recordStore } = setup();
    const tx = jest.spyOn(recordStore, "tx");
    b.add("events", ev("a", 1));
    b.add("events", ev("a", 2));
    b.add("minutes", { sessionId: "s", t: 0 });
    expect(b.pending()).toBe(2);
    await clock.advanceAsync(999);
    expect(await recordStore.count("events")).toBe(0);
    await clock.advanceAsync(1);
    expect(tx).toHaveBeenCalledTimes(1);
    expect(await recordStore.get("events", "a")).toMatchObject({ v: 2 });
    expect(await recordStore.count("minutes")).toBe(1);
    expect(b.pending()).toBe(0);
  });

  it("flushes at batchMax without waiting", async () => {
    const { b, recordStore } = setup();
    ["a", "b", "c"].forEach((id) => b.add("events", ev(id)));
    await flushMicrotasks();
    expect(await recordStore.count("events")).toBe(3);
  });

  it("patches queued records", async () => {
    const { b, recordStore } = setup();
    b.add("events", ev("a"));
    expect(b.patch("events", "a", { clipId: "c" })).toBe(true);
    expect(b.patch("events", "zz", { clipId: "c" })).toBe(false);
    await b.flush();
    expect(await recordStore.get("events", "a")).toMatchObject({ clipId: "c" });
  });

  it("retries once, then requeues (capped), reports, and reports recovery", async () => {
    const { b, clock, recordStore, onError, onRecovered, log } = setup({ batchMax: 100 });
    let fails = 0;
    recordStore.setFault(() => (fails++ < 2 ? "QuotaExceededError" : null));
    b.add("events", ev("a"));
    await b.flush();
    expect(fails).toBe(2);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][1]).toEqual(["events"]);
    expect(b.pending()).toBe(1);
    ["b", "c", "d", "e"].forEach((id) => b.add("events", ev(id)));
    recordStore.setFault(() => "UnknownError");
    await b.flush();
    expect(b.pending()).toBe(4);
    expect(log.warn).toHaveBeenCalledWith("store", expect.stringMatching(/dropped 1/));
    recordStore.setFault(null);
    await clock.advanceAsync(1000);
    expect(await recordStore.count("events")).toBe(4);
    expect(onRecovered).toHaveBeenCalledTimes(1);
  });

  it("drop forgets the queue (a killed page)", async () => {
    const { b, recordStore } = setup({ batchMax: 100 });
    b.add("events", ev("a"));
    expect(b.drop()).toBe(1);
    await b.flush();
    expect(await recordStore.count("events")).toBe(0);
    b.stop();
  });
});
