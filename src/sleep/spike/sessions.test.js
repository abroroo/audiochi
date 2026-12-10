import { createMemoryStore } from "./memoryStore";
import { closeSession, heartbeat, openSession, recoverOrphans } from "./sessions";
import { MAX_ORPHAN_GAP_MS } from "./constants";

const T0 = 1_700_000_000_000;

describe("sessions", () => {
  it("opens, heartbeats and closes a session", async () => {
    const store = createMemoryStore();
    const s = await openSession({ store, now: T0, flags: { videoKeepAwake: true }, id: "a" });
    await heartbeat(store, s, T0 + 30_000);
    expect((await store.getSession("a")).lastHeartbeatAt).toBe(T0 + 30_000);
    await closeSession(store, s, T0 + 60_000, "user");
    expect(await store.getSession("a")).toMatchObject({
      status: "closed", end: T0 + 60_000, endReason: "user", flags: { videoKeepAwake: true },
    });
  });

  it("closes orphaned sessions with a killed gap from the last heartbeat", async () => {
    const store = createMemoryStore();
    const s = await openSession({ store, now: T0, flags: {}, id: "a" });
    await heartbeat(store, s, T0 + 60_000);
    await openSession({ store, now: T0 - 1, flags: {}, id: "done" }).then((d) =>
      closeSession(store, d, T0, "user"),
    );
    const now = T0 + 3600_000;
    const found = await recoverOrphans({ store, now });
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ gapStart: T0 + 60_000, gapEnd: now });
    expect(await store.getSession("a")).toMatchObject({
      status: "closed", endReason: "killed", end: now,
    });
    const [gap] = await store.listEntries("a");
    expect(gap).toMatchObject({ kind: "gap", cause: "killed", start: T0 + 60_000, end: now });
    expect(await recoverOrphans({ store, now })).toEqual([]);
  });

  it("caps the killed gap when the page comes back days later", async () => {
    const store = createMemoryStore();
    await openSession({ store, now: T0, flags: {}, id: "a" });
    const [{ gapEnd }] = await recoverOrphans({ store, now: T0 + 5 * 24 * 3600_000 });
    expect(gapEnd).toBe(T0 + MAX_ORPHAN_GAP_MS);
  });
});
