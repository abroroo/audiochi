import { createAudioPipeline } from "./audioPipeline";
import { createFakeClock } from "./__fixtures__/fakeClock";
import { fakePlatform, flush } from "./__fixtures__/fakes";

function setup() {
  const fp = fakePlatform();
  const events = [];
  const clock = createFakeClock();
  const pipeline = createAudioPipeline({
    ...fp.platform, clock, onEvent: (type, detail) => events.push([type, detail]),
  });
  return { ...fp, events, clock, pipeline };
}

describe("createAudioPipeline", () => {
  it("starts mic, context and worklet and reports levels", async () => {
    const { pipeline, links, contexts } = setup();
    await pipeline.start();
    expect(contexts[0].state).toBe("running");
    expect(pipeline.needsRecovery()).toBe(false);
    links[0].onMsg({ rms: 0.01, peak: 0.02, n: 24000 });
    expect(pipeline.takeLevel()).toMatchObject({ rmsDbfs: -40, frames: 1 });
    expect(pipeline.snapshot()).toEqual({
      ctxState: "running", trackReadyState: "live", trackMuted: false, sampleRate: 48000,
    });
  });

  it("logs track and context events", async () => {
    const { pipeline, streams, contexts, events } = setup();
    await pipeline.start();
    events.length = 0;
    streams[0].track.setMuted(true);
    streams[0].track.setMuted(false);
    contexts[0].setState("interrupted");
    expect(events.map((e) => e[0])).toEqual(["track/mute", "track/unmute", "ctx/statechange"]);
    expect(events[2][1]).toEqual({ state: "interrupted" });
  });

  it("resumes a suspended context without touching the mic", async () => {
    const { pipeline, streams, contexts, events } = setup();
    await pipeline.start();
    contexts[0].setState("suspended");
    expect(pipeline.needsRecovery()).toBe(true);
    expect(await pipeline.recover("visible")).toBe(true);
    expect(streams).toHaveLength(1);
    expect(events.map((e) => e[0])).toContain("recover/ctx-resumed");
  });

  it("re-requests the mic and rewires when the track ended", async () => {
    const { pipeline, streams, links } = setup();
    await pipeline.start();
    streams[0].track.end();
    expect(await pipeline.recover("track/ended")).toBe(true);
    expect(streams).toHaveLength(2);
    expect(links[0].disconnected).toBe(true);
    expect(links).toHaveLength(2);
    expect(pipeline.snapshot().trackReadyState).toBe("live");
  });

  it("rebuilds a closed context", async () => {
    const { pipeline, contexts } = setup();
    await pipeline.start();
    await contexts[0].close();
    expect(await pipeline.recover("tick")).toBe(true);
    expect(contexts).toHaveLength(2);
  });

  it("shares one attempt between concurrent callers and times out a hung resume", async () => {
    const { pipeline, contexts, clock, events } = setup();
    await pipeline.start();
    contexts[0].setState("interrupted");
    contexts[0].resume = () => new Promise(() => {}); // iOS: never settles
    const a = pipeline.recover("tick");
    const b = pipeline.recover("visible");
    expect(a).toBe(b);
    clock.advance(10_000);
    expect(await a).toBe(false);
    expect(events.some(([t, d]) => t === "recover/failed" && d.error === "timeout")).toBe(true);
    await flush();
    expect(pipeline.recover("again")).not.toBe(a);
  });

  it("reports a failed mic re-request", async () => {
    const { pipeline, platform, streams, events } = setup();
    await pipeline.start();
    streams[0].track.end();
    platform.openMic = async () => {
      throw Object.assign(new Error("x"), { name: "NotAllowedError" });
    };
    const failing = createAudioPipeline({ ...platform, onEvent: (t, d) => events.push([t, d]) });
    expect(await failing.recover("tick")).toBe(false);
    expect(events.at(-1)).toEqual(["recover/failed", { reason: "tick", error: "NotAllowedError" }]);
  });

  it("does nothing after stop", async () => {
    const { pipeline, contexts } = setup();
    await pipeline.start();
    await pipeline.stop();
    expect(contexts[0].state).toBe("closed");
    expect(pipeline.needsRecovery()).toBe(false);
    expect(await pipeline.recover("tick")).toBe(false);
  });
});
