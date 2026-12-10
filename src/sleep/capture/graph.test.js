/** @jest-environment node */
import { buildGraph } from "./graph";
import { createCapture } from "./capture";
import { makeConfig } from "../core/config";
import { createFakeClock } from "../core/clock";
import { makeFakeAudio, makeFakeSource } from "./__fixtures__/fakeAudio";

const config = makeConfig();
const msg = (seq) => ({ type: "block", pcm: new Float32Array(1600), rms: 0, peak: 0, seq });

describe("buildGraph", () => {
  it("builds the graph with the device rate and a zero-gain sink", async () => {
    const audio = makeFakeAudio({ sampleRate: 44100 });
    const onMessage = jest.fn();
    const onContextState = jest.fn();
    const g = await buildGraph({ stream: {}, config, ...audio, onMessage, onContextState });
    const [node] = audio.made.nodes;
    expect(g.deviceRate).toBe(44100);
    expect(node.opts.processorOptions).toEqual({
      deviceRate: 44100,
      modelRate: 16000,
      blockSamples: 1600,
    });
    expect(g.state()).toBe("running");
    node.port.onmessage({ data: 1 });
    expect(onMessage).toHaveBeenCalledWith(1);
    audio.made.contexts[0].setState("interrupted");
    expect(onContextState).toHaveBeenLastCalledWith("interrupted");
    const buf = new ArrayBuffer(8);
    g.returnBuffer(buf);
    expect(node.port.postMessage).toHaveBeenCalledWith({ type: "return", buffer: buf }, [buf]);
    await g.teardown();
    await g.teardown();
    expect(audio.made.contexts[0].state).toBe("closed");
    expect(node.port.postMessage).toHaveBeenCalledWith({ type: "stop" });
  });

  it("closes the context and throws a SleepError when the worklet fails", async () => {
    const audio = makeFakeAudio({ failAddModule: true });
    const p = buildGraph({ stream: {}, config, ...audio, onMessage() {}, onContextState() {} });
    await expect(p).rejects.toMatchObject({ code: "captureFailed" });
    expect(audio.made.contexts[0].state).toBe("closed");
  });
});

describe("createCapture", () => {
  function setup(opts) {
    const audio = makeFakeAudio();
    const source = makeFakeSource(opts);
    const events = { blocks: [], track: [], ctx: [], device: 0 };
    const cap = createCapture({
      config,
      clock: createFakeClock({ now: 5000 }),
      captureSource: source,
      ...audio,
      onBlock: (b) => events.blocks.push(b),
      onTrack: (e) => events.track.push(e),
      onContext: (s) => events.ctx.push(s),
      onDevice: () => events.device++,
    });
    return { audio, source, events, cap };
  }

  it("opens, forwards blocks and returns their buffers to the worklet", async () => {
    const { audio, events, cap } = setup();
    await expect(cap.open()).resolves.toEqual({ deviceRate: 48000 });
    const node = audio.made.nodes[0];
    node.port.onmessage({ data: msg(0) });
    node.port.onmessage({ data: { bad: 1 } });
    expect(events.blocks).toHaveLength(1);
    expect(node.port.postMessage).toHaveBeenCalledTimes(1);
  });

  it("reopens the stream on recover only when the track is not live", async () => {
    const { source, events, cap } = setup();
    await cap.open();
    await cap.recover();
    expect(source.opens).toBe(1);
    source.fireTrack("ended");
    source.fireDevice();
    expect(events.track).toEqual(["ended"]);
    expect(events.device).toBe(1);
    await cap.recover();
    expect(source.opens).toBe(2);
    expect(cap.stats().trackState).toBe("live");
    await cap.close();
    cap.dispose();
    source.fireTrack("mute");
    expect(events.track).toEqual(["ended"]);
  });

  it("propagates a failed open", async () => {
    const { cap } = setup({ failOpen: 1 });
    await expect(cap.open()).rejects.toThrow("denied");
  });
});
