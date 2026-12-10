/** @jest-environment node */
import { createPipeline } from "./pipeline";
import { createBus } from "../core/bus";
import { EVENTS } from "../core/events";
import { createFakeClock } from "../core/clock";
import { createIds } from "../core/ids";
import { makeConfig } from "../core/config";
import { createBufferPool } from "../capture/bufferPool";
import { createMinuteAggregator } from "../analytics/minuteAggregator";

const META = {
  labels: ["snoring", "dog", "coughing"],
  temperature: 1,
  unknownEnergyThreshold: 100,
};

/** Blocks of constant amplitude; loud blocks are "snoring" to the fake model. */
function setup({ async = false } = {}) {
  const config = makeConfig();
  const bus = createBus();
  const seen = { opened: [], closed: [], minutes: [], windows: [], episodes: [] };
  bus.on(EVENTS.EVENT_OPENED, (e) => seen.opened.push(e));
  bus.on(EVENTS.EVENT_CLOSED, (e) => seen.closed.push(e));
  bus.on(EVENTS.MINUTE_CLOSED, (m) => seen.minutes.push(m));
  bus.on(EVENTS.DETECT_WINDOW, (w) => seen.windows.push(w));
  bus.on(EVENTS.EPISODE_UPDATED, (e) => seen.episodes.push(e));
  const pool = createBufferPool({ size: 32000, count: 4 });
  const classify = jest.fn((pcm) => {
    let max = 0;
    for (let i = 0; i < pcm.length; i++) max = Math.max(max, Math.abs(pcm[i]));
    const r = {
      logits: Float32Array.from(max > 0.05 ? [8, 0, 0] : [0, 8, 0]),
      embedding: null,
      ms: 1,
      buffer: pcm.buffer,
    };
    return async ? new Promise((res) => setTimeout(() => res(r), 0)) : Promise.resolve(r);
  });
  const clock = createFakeClock({ now: 1_700_000_040_000 });
  const aggregator = createMinuteAggregator({
    config,
    sessionId: "ses_1",
    onMinute: (m) => bus.emit(EVENTS.MINUTE_CLOSED, m),
  });
  const p = createPipeline({
    config,
    bus,
    ids: createIds({ clock }),
    sessionId: "ses_1",
    meta: META,
    classify,
    pool,
    aggregator,
  });
  const t0 = 1_700_000_040_000;
  let k = 0;
  const feed = async (seconds, amp) => {
    for (let i = 0; i < seconds * 10; i++) {
      k++;
      p.pushBlock({ pcm: new Float32Array(1600).fill(amp), at: t0 + k * 100 });
      if (i % 10 === 9) await new Promise((r) => setTimeout(r, 0));
    }
  };
  return { p, seen, feed, classify, pool, t0 };
}

describe("pipeline", () => {
  it("stays quiet on a steady floor, sampling one quiet window in 30", async () => {
    const { p, seen, feed, classify } = setup();
    await feed(90, 0.001);
    p.flush(undefined, { final: true });
    expect(seen.closed).toEqual([]);
    expect(seen.windows.length).toBe(89);
    expect(classify).toHaveBeenCalledTimes(2);
    expect(seen.minutes.reduce((s, m) => s + m.coveredSec, 0)).toBeCloseTo(90, 5);
  });

  it("detects a loud snore run as one event in order, with a minute record", async () => {
    const { p, seen, feed, pool } = setup({ async: true });
    await feed(70, 0.001);
    await feed(8, 0.3);
    await feed(10, 0.001);
    p.flush(undefined, { final: true });
    expect(seen.opened).toHaveLength(1);
    expect(seen.closed).toHaveLength(1);
    const [e] = seen.closed;
    expect(e).toMatchObject({ cls: "snore", sessionId: "ses_1", id: seen.opened[0].id });
    expect((e.end - e.start) / 1000).toBeGreaterThanOrEqual(8);
    expect((e.end - e.start) / 1000).toBeLessThanOrEqual(11);
    const snoreSec = seen.minutes.reduce((s, m) => s + m.secondsByClass.snore, 0);
    expect(snoreSec).toBeGreaterThanOrEqual(8);
    expect(seen.minutes.reduce((s, m) => s + m.eventsByClass.snore, 0)).toBe(1);
    expect(pool.stats().misses).toBe(0);
  });

  it("flush closes an open event at the last good frame and ignores late results", async () => {
    const { p, seen, feed, t0 } = setup({ async: true });
    await feed(70, 0.001);
    await feed(5, 0.3);
    p.flush(t0 + 74_000);
    expect(seen.closed).toHaveLength(1);
    expect(seen.closed[0].end).toBeLessThanOrEqual(t0 + 74_000);
    await new Promise((r) => setTimeout(r, 5));
    expect(seen.closed).toHaveLength(1);
    expect(p.lastBlockAt()).toBe(t0 + 75_000);
  });
});
