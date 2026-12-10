/** @jest-environment node */
import { createClassifierClient } from "./client";
import { createFakeClock } from "../core/clock";
import { makeConfig } from "../core/config";

const config = makeConfig();
const META = { labels: ["a", "b"] };

/** Fake worker: replies after `delayMs` on the fake clock; can hang or crash on demand. */
function makeSpawn(clock, opts = {}) {
  const workers = [];
  const spawn = () => {
    const w = {
      hang: false,
      terminated: false,
      sent: [],
      postMessage(msg) {
        w.sent.push(msg);
        if (w.hang) return;
        const reply =
          msg.type === "load"
            ? opts.failLoad?.()
              ? { type: "error", id: null, code: "modelLoadFailed", message: "x" }
              : { type: "loaded", meta: META }
            : {
                type: "result",
                id: msg.id,
                logits: new Float32Array(2),
                embedding: null,
                ms: 1,
                buffer: msg.buffer,
              };
        clock.setTimeout(() => !w.terminated && w.onmessage({ data: reply }), opts.delayMs ?? 10);
      },
      terminate() {
        w.terminated = true;
      },
    };
    workers.push(w);
    return w;
  };
  return { spawn, workers };
}

const win = () => new Float32Array(4);

describe("classifier client", () => {
  it("loads and classifies", async () => {
    const clock = createFakeClock();
    const { spawn } = makeSpawn(clock);
    const client = createClassifierClient({ spawn, clock, config });
    const meta = client.load({ metadataUrl: "/m" });
    await clock.advanceAsync(10);
    await expect(meta).resolves.toEqual(META);
    const r = client.classify(win());
    await clock.advanceAsync(10);
    await expect(r).resolves.toMatchObject({ logits: expect.any(Float32Array), ms: 1 });
    expect(client.stats()).toMatchObject({ sent: 1, results: 1 });
  });

  it("keeps one in flight and lets the latest pending window win", async () => {
    const clock = createFakeClock();
    const { spawn } = makeSpawn(clock);
    const client = createClassifierClient({ spawn, clock, config });
    const loaded = client.load({});
    await clock.advanceAsync(10);
    await loaded;
    const a = client.classify(win());
    const b = client.classify(win());
    const c = client.classify(win());
    await expect(b).resolves.toMatchObject({ skipped: true, reason: "replaced" });
    await clock.advanceAsync(30);
    await expect(a).resolves.toHaveProperty("logits");
    await expect(c).resolves.toHaveProperty("logits");
    expect(client.stats().skipped).toBe(1);
  });

  it("times out, reports failure, resolves as skipped while down, and restarts", async () => {
    const clock = createFakeClock();
    const { spawn, workers } = makeSpawn(clock);
    const onFailed = jest.fn();
    const onRecovered = jest.fn();
    const client = createClassifierClient({ spawn, clock, config, onFailed, onRecovered });
    const loaded = client.load({});
    await clock.advanceAsync(10);
    await loaded;
    workers[0].hang = true;
    const r = client.classify(win());
    await clock.advanceAsync(config.worker.timeoutMs);
    await expect(r).resolves.toMatchObject({ skipped: true, reason: "down" });
    expect(onFailed.mock.calls[0][0].code).toBe("workerTimeout");
    expect(workers[0].terminated).toBe(true);
    await expect(client.classify(win())).resolves.toMatchObject({ reason: "down" });
    await clock.advanceAsync(config.worker.restartBackoffMs[0] + 10);
    expect(onRecovered).toHaveBeenCalledTimes(1);
    expect(client.isUp()).toBe(true);
    expect(workers).toHaveLength(2);
  });

  it("backs off through the schedule when restarts fail", async () => {
    const clock = createFakeClock();
    let failing = false;
    const { spawn, workers } = makeSpawn(clock, { failLoad: () => failing });
    const client = createClassifierClient({ spawn, clock, config, onRecovered: jest.fn() });
    const loaded = client.load({});
    await clock.advanceAsync(10);
    await loaded;
    failing = true;
    workers[0].onerror({ message: "boom" });
    const [b1, b2] = config.worker.restartBackoffMs;
    await clock.advanceAsync(b1 + 10);
    expect(workers).toHaveLength(2);
    await clock.advanceAsync(b2 - 1);
    expect(workers).toHaveLength(2);
    failing = false;
    await clock.advanceAsync(20);
    expect(workers).toHaveLength(3);
    expect(client.isUp()).toBe(true);
    client.terminate();
    expect(workers[2].terminated).toBe(true);
  });

  it("rejects load on an error reply and on timeout", async () => {
    const clock = createFakeClock();
    const failing = createClassifierClient({
      spawn: makeSpawn(clock, { failLoad: () => true }).spawn,
      clock,
      config,
    });
    const p1 = failing.load({});
    await clock.advanceAsync(10);
    await expect(p1).rejects.toMatchObject({ code: "modelLoadFailed" });

    const { spawn } = makeSpawn(clock, { delayMs: config.worker.loadTimeoutMs + 100 });
    const hanging = createClassifierClient({ spawn, clock, config });
    const p2 = hanging.load({});
    p2.catch(() => {});
    await clock.advanceAsync(config.worker.loadTimeoutMs + 200);
    await expect(p2).rejects.toMatchObject({ message: "load timeout" });
  });

  it("ignores malformed and stale replies", async () => {
    const clock = createFakeClock();
    const { spawn, workers } = makeSpawn(clock);
    const warn = jest.fn();
    const client = createClassifierClient({ spawn, clock, config, log: { warn, error() {} } });
    const loaded = client.load({});
    await clock.advanceAsync(10);
    await loaded;
    workers[0].onmessage({ data: { type: "bogus" } });
    workers[0].onmessage({
      data: { type: "result", id: 99, logits: new Float32Array(1), embedding: null },
    });
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
