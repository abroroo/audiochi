/** @jest-environment node */
import { createMemoryStore } from "./memoryStore";
import { createBus } from "../core/bus";
import { EVENTS } from "../core/events";

describe("memoryStore", () => {
  it("keeps sessions and gaps and collects bus records", async () => {
    const store = createMemoryStore();
    const bus = createBus();
    const detach = store.attach(bus);
    await store.sessions.create({ id: "s", status: "arming" });
    await store.sessions.update("s", { status: "recording" });
    expect(await store.sessions.get("s")).toEqual({ id: "s", status: "recording" });
    await expect(store.sessions.update("x", {})).rejects.toThrow(/no session/);
    store.gaps.put({ id: "g2", start: 5 });
    store.gaps.put({ id: "g1", start: 1 });
    bus.emit(EVENTS.EVENT_CLOSED, { id: "e" });
    bus.emit(EVENTS.EPISODE_UPDATED, { id: "p", n: 1 });
    bus.emit(EVENTS.EPISODE_UPDATED, { id: "p", n: 2 });
    bus.emit(EVENTS.MINUTE_CLOSED, { t: 0 });
    detach();
    bus.emit(EVENTS.EVENT_CLOSED, { id: "late" });
    const snap = store.snapshot();
    expect(snap.gaps.map((g) => g.id)).toEqual(["g1", "g2"]);
    expect(snap.events).toEqual([{ id: "e" }]);
    expect(snap.episodes).toEqual([{ id: "p", n: 2 }]);
    expect(snap.minutes).toHaveLength(1);
    await store.sessions.remove("s");
    expect(store.snapshot().sessions).toEqual([]);
  });
});
