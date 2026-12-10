/** @jest-environment node */
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { exportJson, exportJsonChunks, importJson, FORMAT_VERSION } from "./exportImport";
import { createIdbRecordStore } from "./recordStore.idb";
import { createMemoryRecordStore } from "./memoryStore";
import { createRepos } from "./repos";
import { createSim, finishNight } from "../__sim__/runNight";
import { train, MIN } from "../__sim__/script";
import { coveredMs } from "../session/gaps";
import { createBus } from "../core/bus";
import { createFakeClock } from "../core/clock";
import { makeConfig } from "../core/config";
import { ERROR_CODES } from "../core/errors";

jest.setTimeout(60000);

/** A night summary from records alone (the M3 nightSummary will use the same inputs). */
async function summaries(recordStore, config) {
  const repos = createRepos({ recordStore, clock: createFakeClock(), config, bus: createBus() });
  const out = [];
  for (const s of await repos.sessions.list({ reverse: false })) {
    const [events, episodes, gaps, minutes] = await Promise.all([
      repos.events.bySession(s.id),
      repos.episodes.bySession(s.id),
      repos.gaps.bySession(s.id),
      repos.minutes.bySession(s.id),
    ]);
    const byClass = {};
    events.forEach((e) => (byClass[e.cls] = (byClass[e.cls] || 0) + 1));
    out.push({
      id: s.id,
      nightOf: s.nightOf,
      coveredMs: coveredMs(s.start, s.end, gaps),
      byClass,
      episodes: episodes.map((e) => [e.start, e.end, e.regular]),
      snoreSec: minutes.reduce((t, m) => t + m.secondsByClass.snore, 0),
      minutes: minutes.length,
    });
  }
  return out;
}

async function recordedNight() {
  const sim = createSim({ sounds: train("snore", 20 * MIN, 50 * MIN, 3000, 1000) });
  const e = sim.boot();
  e.supervisor.check();
  await sim.clock.advanceAsync(0);
  e.supervisor.start({});
  await sim.clock.advanceAsync(30 * MIN);
  e.supervisor.pause();
  await sim.clock.advanceAsync(5 * MIN);
  e.supervisor.resume();
  await sim.clock.advanceAsync(55 * MIN);
  await finishNight(sim, e);
  return sim;
}

describe("JSON export and import", () => {
  it("re-imports into a clean profile with identical summaries and records", async () => {
    const sim = await recordedNight();
    const deps = { recordStore: sim.recordStore, clock: sim.clock, config: sim.config };
    const config = makeConfig({ store: { exportPageSize: 7 } }); // force paging
    const json = await exportJson({ ...deps, config });
    const clean = createIdbRecordStore({ factory: new IDBFactory(), IDBKeyRange });
    const report = await importJson({ recordStore: clean, config, data: json });
    expect(report.imported.sessions).toBe(1);
    expect(report.imported.minutes).toBe(85); // 90 min minus the 5 min pause
    expect(Object.values(report.invalid).every((n) => n === 0)).toBe(true);
    const before = await summaries(sim.recordStore, sim.config);
    expect(before[0].byClass.snore).toBeGreaterThan(0);
    expect(before[0].coveredMs).toBeCloseTo(85 * MIN, -4);
    expect(await summaries(clean, sim.config)).toEqual(before);
    const again = JSON.parse(await exportJson({ recordStore: clean, clock: sim.clock, config }));
    const first = JSON.parse(json);
    expect(again.events).toEqual(first.events.map((e) => ({ ...e, clipId: null })));
    expect({ ...again, events: null }).toEqual({ ...first, events: null });
  });

  it("streams one valid JSON document in pieces", async () => {
    const recordStore = createMemoryRecordStore();
    await recordStore.put("tags", { id: "t1", name: "alcohol", kind: "factor", archived: false });
    const chunks = [];
    const deps = { recordStore, clock: createFakeClock({ now: 5 }), config: makeConfig() };
    for await (const c of exportJsonChunks(deps)) chunks.push(c);
    expect(chunks.length).toBeGreaterThan(8);
    expect(JSON.parse(chunks.join(""))).toMatchObject({
      format: "audiochi-sleep",
      formatVersion: FORMAT_VERSION,
      exportedAt: 5,
      schemaVersion: 1,
      tags: [{ id: "t1" }],
      sessions: [],
    });
  });

  it("skips duplicates and invalid records and reports counts", async () => {
    const recordStore = createMemoryRecordStore();
    const config = makeConfig();
    await recordStore.put("tags", { id: "t1", name: "old", kind: "factor" });
    const data = {
      format: "audiochi-sleep",
      formatVersion: 1,
      tags: [
        { id: "t1", name: "new" },
        { id: "t2", name: "x" },
        { id: "t2", name: "dup" },
        { name: "no id" },
      ],
      gaps: [{ id: "g", sessionId: "s", start: "bad" }],
    };
    const r = await importJson({ recordStore, config, data });
    expect(r.imported.tags).toBe(1);
    expect(r.skipped.tags).toBe(2);
    expect(r.invalid).toMatchObject({ tags: 1, gaps: 1 });
    expect((await recordStore.get("tags", "t1")).name).toBe("old");
  });

  it("refuses files that are not exports, and exports from a newer app", async () => {
    const recordStore = createMemoryRecordStore();
    const config = makeConfig();
    const run = (data) => importJson({ recordStore, config, data });
    await expect(run("{oops")).rejects.toMatchObject({ code: ERROR_CODES.IMPORT_INVALID });
    await expect(run({ format: "other", formatVersion: 1 })).rejects.toMatchObject({
      code: ERROR_CODES.IMPORT_INVALID,
    });
    await expect(run({ format: "audiochi-sleep", formatVersion: 99 })).rejects.toMatchObject({
      code: ERROR_CODES.IMPORT_TOO_NEW,
    });
  });
});
