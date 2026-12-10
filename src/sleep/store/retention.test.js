/** @jest-environment node */
import { createRetention } from "./retention";
import { createRepos } from "./repos";
import { createMemoryRecordStore } from "./memoryStore";
import { createIdbClipStore } from "./clipStore.idb";
import { createFakeClock } from "../core/clock";
import { createBus } from "../core/bus";
import { makeConfig } from "../core/config";

const MB = 1024 * 1024;
const DAY = 86400e3;

async function setup(overrides = {}) {
  const clock = createFakeClock({ now: 100 * DAY });
  const recordStore = createMemoryRecordStore();
  const config = makeConfig(overrides);
  const repos = createRepos({ recordStore, clock, config, bus: createBus() });
  const clipStore = createIdbClipStore({ recordStore });
  const retention = createRetention({ repos, clipStore, clock, config });
  await repos.sessions.create({ id: "s1", start: 1, end: 2, status: "closed" });
  const add = async (
    id,
    { start = 1, expiresAt = 200 * DAY, starred = false, bytes = MB, file = true } = {},
  ) => {
    repos.events.add({
      id: `e_${id}`,
      sessionId: "s1",
      start,
      end: start + 1,
      cls: "snore",
      clipId: id,
    });
    await repos.clips.put({
      id,
      eventId: `e_${id}`,
      sessionId: "s1",
      start,
      expiresAt,
      starred,
      bytes,
    });
    if (file) await clipStore.write(id, new Uint8Array(4));
  };
  const clipIds = async () => (await repos.clips.all()).map((c) => c.id).sort();
  const eventClip = async (id) =>
    (await repos.events.bySession("s1")).find((e) => e.id === `e_${id}`).clipId;
  return { retention, repos, clipStore, add, clipIds, eventClip };
}

describe("retention", () => {
  it("deletes expired unstarred clips (file, record, event link) and keeps starred ones", async () => {
    const t = await setup();
    await t.add("old", { expiresAt: 50 * DAY });
    await t.add("star", { expiresAt: 50 * DAY, starred: true });
    await t.add("new");
    const r = await t.retention.run();
    expect(r.expired).toBe(1);
    expect(await t.clipIds()).toEqual(["new", "star"]);
    expect((await t.clipStore.list()).sort()).toEqual(["new", "star"]);
    expect(await t.eventClip("old")).toBeNull();
  });

  it("keeps clip bytes under retention.maxClipMb, oldest unstarred first", async () => {
    const t = await setup({ retention: { maxClipMb: 2 } });
    await t.add("a", { start: 1, starred: true });
    await t.add("b", { start: 2 });
    await t.add("c", { start: 3 });
    await t.add("d", { start: 4 });
    expect((await t.retention.run()).overCap).toBe(2);
    expect(await t.clipIds()).toEqual(["a", "d"]);
  });

  it("removes orphan files and records whose file is missing", async () => {
    const t = await setup();
    await t.clipStore.write("orphan", new Uint8Array(1));
    await t.add("lost", { file: false });
    await t.add("ok");
    expect(await t.retention.run()).toMatchObject({ orphanFiles: 1, missingFiles: 1 });
    expect(await t.clipStore.list()).toEqual(["ok"]);
    expect(await t.clipIds()).toEqual(["ok"]);
    expect(await t.eventClip("lost")).toBeNull();
  });

  it("trims each session's persisted log", async () => {
    const t = await setup({ store: { logCapacity: 10 } });
    for (let i = 0; i < 12; i++)
      t.repos.logs.add("s1", { seq: i, at: i, level: "warn", where: "w", message: "m" });
    expect((await t.retention.run()).logsTrimmed).toBe(2);
  });
});
