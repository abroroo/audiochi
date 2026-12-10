import { createWakeLock } from "./wakeLock";
import { FakeDoc, fakeWakeLock, flush } from "./__fixtures__/fakes";

function setup() {
  const doc = new FakeDoc();
  const wl = fakeWakeLock();
  const events = [];
  const lock = createWakeLock({
    request: wl.request, doc, onEvent: (type, detail) => events.push([type, detail]),
  });
  return { doc, wl, events, lock };
}

describe("createWakeLock", () => {
  it("acquires on enable and re-acquires after a release while visible", async () => {
    const { wl, events, lock } = setup();
    expect(await lock.enable()).toBe(true);
    expect(lock.held()).toBe(true);
    await wl.sentinels[0].release();
    await flush();
    expect(wl.sentinels).toHaveLength(2);
    expect(lock.held()).toBe(true);
    expect(events.map((e) => e[0])).toEqual(["wake/acquired", "wake/release", "wake/acquired"]);
  });

  it("waits while hidden and re-acquires on visibilitychange", async () => {
    const { doc, wl, lock } = setup();
    await lock.enable();
    doc.visibilityState = "hidden";
    await wl.sentinels[0].release();
    await flush();
    expect(lock.held()).toBe(false);
    doc.setVisibility("visible");
    await flush();
    expect(lock.held()).toBe(true);
  });

  it("logs refusal and unsupported browsers", async () => {
    const { wl, events, lock } = setup();
    wl.refuse = true;
    expect(await lock.enable()).toBe(false);
    expect(events[0]).toEqual(["wake/refused", { why: "start", error: "NotAllowedError" }]);
    const none = createWakeLock({ request: null, doc: new FakeDoc(), onEvent: () => {} });
    expect(await none.enable()).toBe(false);
  });

  it("stops re-acquiring after disable", async () => {
    const { doc, wl, lock } = setup();
    await lock.enable();
    await lock.disable();
    doc.setVisibility("visible");
    await flush();
    expect(wl.sentinels).toHaveLength(1);
    expect(lock.held()).toBe(false);
  });
});
