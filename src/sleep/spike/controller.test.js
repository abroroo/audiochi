import { createSpikeController } from "./controller";
import { createMemoryStore } from "./memoryStore";
import { createFakeClock } from "./__fixtures__/fakeClock";
import { fakePlatform, flush } from "./__fixtures__/fakes";

const INTERVAL = 30_000;

async function setup(overrides = {}) {
  const fp = fakePlatform();
  Object.assign(fp.platform, overrides);
  const store = createMemoryStore();
  const clock = createFakeClock();
  const spike = createSpikeController({
    store, clock, platform: fp.platform, intervalMs: INTERVAL,
  });
  const entries = async (id) => store.listEntries(id);
  return { ...fp, store, clock, spike, entries };
}

async function advance(clock, ms) {
  clock.advance(ms);
  await flush();
  await flush();
}

describe("createSpikeController", () => {
  it("logs a sample at start and every interval with all fields", async () => {
    const { spike, clock, entries, links } = await setup();
    const s = await spike.start({ silentAudioHack: false });
    links[0].onMsg({ rms: 0.01, n: 24000 });
    await advance(clock, INTERVAL);
    const samples = (await entries(s.id)).filter((e) => e.kind === "sample");
    expect(samples).toHaveLength(2);
    expect(samples[1]).toMatchObject({
      rmsDbfs: -40, frames: 1, ctxState: "running", trackMuted: false, trackReadyState: "live",
      visibility: "visible", wakeHeld: true, batteryLevel: 0.8, charging: true,
    });
    expect(spike.status()).toMatchObject({ running: true, wakeHeld: true, storeErrors: 0 });
  });

  it("logs lifecycle events and recovers when the page comes back", async () => {
    const { spike, clock, entries, contexts, platform } = await setup();
    const s = await spike.start({});
    platform.doc.visibilityState = "hidden";
    platform.doc.dispatchEvent(new Event("visibilitychange"));
    contexts[0].setState("suspended");
    await flush();
    platform.doc.setVisibility("visible");
    await advance(clock, 10);
    expect(contexts[0].state).toBe("running");
    const types = (await entries(s.id)).filter((e) => e.kind === "event").map((e) => e.type);
    expect(types).toEqual(expect.arrayContaining([
      "session/start", "wake/acquired", "page/visibilitychange", "ctx/statechange",
      "recover/try", "recover/ctx-resumed",
    ]));
  });

  it("re-requests the mic after the track ends", async () => {
    const { spike, streams } = await setup();
    await spike.start({});
    streams[0].track.end();
    await flush();
    await flush();
    expect(streams).toHaveLength(2);
    expect(spike.status().audio.trackReadyState).toBe("live");
  });

  it("starts opted-in hacks and logs failures without stopping the night", async () => {
    const stopHack = jest.fn();
    const { spike, entries } = await setup({
      hacks: {
        silentAudioHack: async () => ({ stop: stopHack }),
        videoKeepAwake: async () => {
          throw Object.assign(new Error("no"), { name: "NotAllowedError" });
        },
      },
    });
    const s = await spike.start({ silentAudioHack: true, videoKeepAwake: true });
    await spike.stop();
    const events = (await entries(s.id)).filter((e) => e.kind === "event");
    expect(events.find((e) => e.type === "hack/on")).toMatchObject({ flag: "silentAudioHack" });
    expect(events.find((e) => e.type === "hack/failed")).toMatchObject({ flag: "videoKeepAwake" });
    expect(stopHack).toHaveBeenCalled();
  });

  it("stops cleanly: final sample, closed session, resources released", async () => {
    const { spike, store, clock, entries, contexts, wake } = await setup();
    const s = await spike.start({});
    clock.advance(5000);
    const closed = await spike.stop("user");
    expect(closed.id).toBe(s.id);
    expect(await store.getSession(s.id)).toMatchObject({ status: "closed", endReason: "user" });
    expect(contexts[0].state).toBe("closed");
    expect(wake.sentinels[0].released).toBe(true);
    const list = await entries(s.id);
    expect(list.at(-1)).toMatchObject({ type: "session/stop" });
    expect(list.filter((e) => e.kind === "sample")).toHaveLength(2);
    expect(spike.status().running).toBe(false);
    expect(await spike.stop()).toBeNull();
  });

  it("closes the session and rethrows when the mic is refused", async () => {
    const denied = Object.assign(new Error("denied"), { name: "NotAllowedError" });
    const { spike, store } = await setup({ openMic: async () => { throw denied; } });
    await expect(spike.start({})).rejects.toBe(denied);
    const [s] = await store.listSessions();
    expect(s).toMatchObject({ status: "closed", endReason: "micFailed" });
    expect(spike.status().running).toBe(false);
  });

  it("counts store failures but keeps sampling", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    const { spike, store, clock } = await setup();
    await spike.start({});
    store.failNext(2);
    await advance(clock, INTERVAL);
    await advance(clock, INTERVAL);
    expect(spike.status().storeErrors).toBe(2);
    expect(spike.status().lastSample).not.toBeNull();
    expect(quiet).toHaveBeenCalled();
    quiet.mockRestore();
  });
});
