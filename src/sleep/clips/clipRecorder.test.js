/** @jest-environment node */
import { createClipRecorder } from "./clipRecorder";
import { parseWav } from "./wav";
import { createBus } from "../core/bus";
import { createFakeClock } from "../core/clock";
import { createIds } from "../core/ids";
import { makeConfig } from "../core/config";
import { EVENTS } from "../core/events";
import { createRepos } from "../store/repos";
import { createMemoryRecordStore } from "../store/memoryStore";
import { createIdbClipStore } from "../store/clipStore.idb";

function setup({ clips = {}, disabled = false } = {}) {
  const clock = createFakeClock({ now: 0 });
  const bus = createBus();
  const config = makeConfig({ clips });
  const recordStore = createMemoryRecordStore();
  const repos = createRepos({ recordStore, clock, config, bus });
  repos.attach();
  const clipStore = createIdbClipStore({ recordStore });
  const seen = [];
  bus.onAny((type, p) => type.startsWith("clip/") && seen.push([type, p]));
  const errors = [];
  bus.on(EVENTS.STORE_ERROR, (e) => errors.push(e));
  const ids = createIds({ clock });
  const rec = createClipRecorder({
    bus,
    config,
    ids,
    sessionId: "s1",
    clipStore,
    repos,
    isDisabled: () => disabled,
  });
  let at = 0;
  const blocks = (n) => {
    for (let i = 0; i < n; i++) rec.pushBlock(new Float32Array(1600).fill(0.25), (at += 100));
  };
  return { bus, repos, recordStore, clipStore, rec, seen, errors, blocks, now: () => at };
}

const event = (id, start, end, extra = {}) => ({
  id,
  sessionId: "s1",
  start,
  end,
  cls: "cough",
  meanP: 0.9,
  peakSnrDb: 20,
  unknownShare: 0,
  episodeId: null,
  clipId: null,
  peakP: 0.9,
  ...extra,
});

async function oneEvent(t, id, start, extra) {
  t.blocks(30);
  const e = event(id, start ?? t.now() - 1000, t.now(), extra);
  t.bus.emit(EVENTS.EVENT_OPENED, { id, sessionId: "s1", start: e.start, cls: e.cls, end: null });
  t.blocks(10);
  t.bus.emit(EVENTS.EVENT_CLOSED, { ...e, end: t.now() - 500 });
  t.blocks(10);
  await t.rec.idle();
  return e;
}

describe("clip recorder", () => {
  it("saves a WAV with pre- and post-roll, records it and links the event", async () => {
    const t = setup();
    await oneEvent(t, "evt_a");
    const [clip] = await t.repos.clips.bySession("s1");
    expect(clip).toMatchObject({ eventId: "evt_a", format: "wav", backend: "idb", cls: "cough" });
    expect(clip.durationSec).toBeCloseTo(1 + 2 + 1 + 0.5, 1);
    const wav = parseWav(new Uint8Array(await (await t.clipStore.read(clip.id)).arrayBuffer()));
    expect(wav.samples[0]).toBe(Math.round(0.25 * 32767));
    expect((await t.repos.events.bySession("s1"))[0].clipId).toBe(clip.id);
    expect(t.seen).toEqual([[EVENTS.CLIP_SAVED, { eventId: "evt_a", clipId: clip.id }]]);
  });

  it("replaces the worst clip: old file, record and event link are removed", async () => {
    const t = setup({ clips: { quota: { cough: 1 } } });
    await oneEvent(t, "evt_a", undefined, { meanP: 0.8 });
    await oneEvent(t, "evt_b", undefined, { meanP: 0.95 });
    await t.rec.idle();
    const clips = await t.repos.clips.bySession("s1");
    expect(clips.map((c) => c.eventId)).toEqual(["evt_b"]);
    expect(await t.clipStore.list()).toEqual([clips[0].id]);
    const events = await t.repos.events.bySession("s1");
    expect(events.find((e) => e.id === "evt_a").clipId).toBeNull();
  });

  it("skips with a reason: disabled, policy, or no matching open", async () => {
    const t = setup({ disabled: true });
    await oneEvent(t, "evt_a");
    t.bus.emit(EVENTS.EVENT_CLOSED, event("evt_z", 0, 1));
    expect(t.seen.map(([, p]) => p.reason)).toEqual(["disabled", "noAudio"]);
    expect(await t.clipStore.list()).toEqual([]);
  });

  it("publishes a full disk as store/error and frees the slot", async () => {
    const t = setup({ clips: { quota: { cough: 1 } } });
    t.recordStore.setFault((op, store) => (store === "clipBlobs" ? "QuotaExceededError" : null));
    await oneEvent(t, "evt_a");
    expect(t.errors).toEqual([{ op: "clip", store: "clips", error: "QuotaExceededError" }]);
    expect(t.seen.at(-1)).toEqual([EVENTS.CLIP_SKIPPED, { eventId: "evt_a", reason: "error" }]);
    t.recordStore.setFault(null);
    await oneEvent(t, "evt_b");
    expect(await t.clipStore.list()).toHaveLength(1);
  });

  it("flush cuts a clip still waiting for post-roll; init seeds the policy", async () => {
    const t = setup({ clips: { quota: { cough: 1 } } });
    t.blocks(30);
    t.bus.emit(EVENTS.EVENT_OPENED, { id: "evt_a", sessionId: "s1", start: 2000, cls: "cough" });
    t.blocks(5);
    t.bus.emit(EVENTS.EVENT_CLOSED, event("evt_a", 2000, t.now()));
    t.rec.flush();
    await t.rec.dispose();
    expect(await t.clipStore.list()).toHaveLength(1);
    const again = createClipRecorder({
      bus: t.bus,
      config: makeConfig({ clips: { quota: { cough: 1 } } }),
      ids: createIds({ clock: { now: () => 9 } }),
      sessionId: "s1",
      clipStore: t.clipStore,
      repos: t.repos,
      isDisabled: () => false,
    });
    await again.init();
    for (let i = 1; i <= 30; i++) again.pushBlock(new Float32Array(1600), t.now() + i * 100);
    const end = t.now() + 3000;
    t.bus.emit(EVENTS.EVENT_OPENED, {
      id: "evt_b",
      sessionId: "s1",
      start: end - 500,
      cls: "cough",
    });
    t.bus.emit(EVENTS.EVENT_CLOSED, event("evt_b", end - 500, end, { meanP: 0.8 }));
    expect(t.seen.at(-1)[1]).toEqual({ eventId: "evt_b", reason: "quotaFull" });
  });
});
