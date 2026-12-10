import { createJournal } from "./journal";
import { createMemoryStore } from "./memoryStore";
import { createFakeClock } from "./__fixtures__/fakeClock";

describe("createJournal", () => {
  it("stamps entries with session id and time", async () => {
    const store = createMemoryStore();
    const clock = createFakeClock(1000);
    const j = createJournal({ store, clock, sessionId: "s1" });
    await j.event("page/pagehide", { persisted: false });
    clock.advance(5);
    await j.sample({ rmsDbfs: -50 });
    await j.gap(1, 2, "muted");
    const entries = await store.listEntries("s1");
    expect(entries.map((e) => [e.kind, e.t])).toEqual([
      ["event", 1000], ["sample", 1005], ["gap", 1005],
    ]);
    expect(entries[0]).toMatchObject({ type: "page/pagehide", persisted: false });
    expect(j.stats()).toMatchObject({ writes: 3, errors: 0 });
  });

  it("counts write failures without throwing and keeps a bounded tail", async () => {
    const store = createMemoryStore();
    const onError = jest.fn();
    const clock = createFakeClock();
    const j = createJournal({ store, clock, sessionId: "s", tailSize: 2, onError });
    store.failNext(1);
    expect(await j.event("a")).toBe(false);
    expect(await j.event("b")).toBe(true);
    await j.event("c");
    const stats = j.stats();
    expect(stats.errors).toBe(1);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(stats.tail.map((e) => e.type)).toEqual(["b", "c"]);
  });
});
