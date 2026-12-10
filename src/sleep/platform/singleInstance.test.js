/** @jest-environment node */
import { createSingleInstance } from "./singleInstance";
import { createFakeClock, flushMicrotasks } from "../core/clock";

/** In-memory Web Locks with ifAvailable semantics. */
function fakeLocks() {
  const held = new Set();
  return {
    async request(name, opts, cb) {
      if (held.has(name)) return cb(null);
      held.add(name);
      await cb({ name });
      held.delete(name);
    },
    query: async () => ({ held: [...held].map((name) => ({ name })) }),
  };
}

/** BroadcastChannel between instances in one process. */
function fakeBroadcast() {
  const all = new Set();
  return class {
    constructor(name) {
      this.name = name;
      all.add(this);
    }
    postMessage(data) {
      for (const c of all)
        if (c !== this && c.name === this.name) queueMicrotask(() => c.onmessage?.({ data }));
    }
    close() {
      all.delete(this);
    }
  };
}

describe("single instance", () => {
  it("uses Web Locks: a second tab cannot acquire until the first releases", async () => {
    const locks = fakeLocks();
    const clock = createFakeClock();
    const a = createSingleInstance({ name: "n", locks, clock });
    const b = createSingleInstance({ name: "n", locks, clock });
    expect(await a.acquire()).toBe(true);
    expect(await b.busy()).toBe(true);
    expect(await b.acquire()).toBe(false);
    await a.release();
    await flushMicrotasks();
    expect(await b.acquire()).toBe(true);
  });

  it("falls back to a BroadcastChannel ping", async () => {
    const BC = fakeBroadcast();
    const clock = createFakeClock();
    const a = createSingleInstance({ name: "n", BroadcastChannelImpl: BC, clock });
    const b = createSingleInstance({ name: "n", BroadcastChannelImpl: BC, clock });
    const pa = a.acquire();
    await clock.advanceAsync(300);
    expect(await pa).toBe(true);
    const pb = b.acquire();
    await flushMicrotasks();
    expect(await pb).toBe(false);
    await a.release();
    const pb2 = b.acquire();
    await clock.advanceAsync(300);
    expect(await pb2).toBe(true);
  });
});
