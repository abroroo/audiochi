/** @jest-environment node */
import { createMemoryRecordStore } from "../memoryStore";
import { createRepos } from "./index";
import { createBus } from "../../core/bus";
import { createFakeClock } from "../../core/clock";
import { makeConfig } from "../../core/config";
import { DEFAULT_TAGS } from "../defaultTags";

async function make() {
  const recordStore = createMemoryRecordStore();
  await recordStore.open();
  const repos = createRepos({
    recordStore,
    clock: createFakeClock(),
    config: makeConfig(),
    bus: createBus(),
  });
  return repos;
}

describe("labels repo", () => {
  it("stores one label per event, trims names, rejects unknown verdicts", async () => {
    const repos = await make();
    const base = { eventId: "e1", sessionId: "s", cls: "snore", at: 1 };
    await repos.labels.set({ ...base, verdict: "me" });
    await repos.labels.set({ ...base, verdict: "other", relabel: "  fan click  " });
    expect(await repos.labels.get("e1")).toMatchObject({
      verdict: "other",
      relabel: "fan click",
      embedding64: null,
    });
    expect(() => repos.labels.set({ ...base, verdict: "bogus" })).toThrow(/unknown verdict/);
    await repos.labels.set({ ...base, eventId: "e2", verdict: "partner", relabel: "ignored?" });
    expect((await repos.labels.forEvents(["e1", "e2", "e3"])).map((l) => l.eventId)).toEqual([
      "e1",
      "e2",
    ]);
    await repos.labels.remove("e1");
    expect(await repos.labels.get("e1")).toBeUndefined();
  });
});

describe("tags repo", () => {
  it("seeds the default tags once, then keeps the person's changes", async () => {
    const repos = await make();
    expect((await repos.tags.list()).map((t) => t.id).sort()).toEqual(
      DEFAULT_TAGS.map((t) => t.id).sort(),
    );
    await repos.tags.archive("tag_alcohol");
    await repos.tags.put({ id: "tag_fan", name: "Fan on" });
    const list = await repos.tags.list();
    expect(list.find((t) => t.id === "tag_alcohol").archived).toBe(true);
    expect(list.find((t) => t.id === "tag_fan")).toMatchObject({ archived: false, kind: "factor" });
    expect(list).toHaveLength(DEFAULT_TAGS.length + 1);
  });
});
