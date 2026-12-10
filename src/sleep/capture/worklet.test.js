/** @jest-environment node */
/**
 * Checks the built worklet (public/worklets/sleep-capture.js): it is up to date with its sources,
 * and its inlined resampler gives exactly the same output as src/ml/resample.js.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { StreamingResampler } from "../../ml/resample";

const root = path.join(__dirname, "../../..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const MARKER = "/*__RESAMPLER__*/";

/** Mirror of scripts/build-worklet.mjs (that file is ESM-only and runs under plain node). */
function expectedSource() {
  const resampler = read("src/ml/resample.js").replace(
    /^export\s+(?=(class|function|const|let)\b)/gm,
    "",
  );
  return read("scripts/sleep-capture.template.js").replace(MARKER, resampler.trim());
}

function loadProcessor(deviceRate) {
  let Processor = null;
  class AudioWorkletProcessor {
    constructor() {
      this.port = {
        posted: [],
        postMessage: (m, transfer) => this.port.posted.push({ m, transfer }),
      };
    }
  }
  const sandbox = {
    AudioWorkletProcessor,
    registerProcessor: (name, cls) => {
      expect(name).toBe("sleep-capture");
      Processor = cls;
    },
    sampleRate: deviceRate,
    currentTime: 0,
    Float32Array,
    Math,
  };
  vm.runInNewContext(read("public/worklets/sleep-capture.js"), sandbox);
  return { Processor, sandbox };
}

const sine = (n, rate) =>
  Float32Array.from({ length: n }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 440 * i) / rate));

describe("sleep-capture worklet", () => {
  it("is built from the current template and resampler", () => {
    const built = read("public/worklets/sleep-capture.js");
    expect(built.endsWith(expectedSource())).toBe(true);
  });

  it("matches src/ml/resample.js sample for sample at 48 kHz", () => {
    const { Processor } = loadProcessor(48000);
    const node = new Processor({ processorOptions: { modelRate: 16000, blockSamples: 1600 } });
    const input = sine(48000, 48000);
    const ref = new StreamingResampler(48000, 16000);
    const expected = [];
    for (let i = 0; i < input.length; i += 128) {
      const q = input.subarray(i, i + 128);
      expect(node.process([[q, q]])).toBe(true); // stereo, identical channels -> same mono
      expected.push(...ref.push(q));
    }
    const blocks = node.port.posted.map((p) => p.m);
    expect(blocks.length).toBe(Math.floor(expected.length / 1600));
    blocks.forEach((b, k) => {
      expect(b.seq).toBe(k);
      expect(b.pcm.length).toBe(1600);
      expect(Array.from(b.pcm)).toEqual(expected.slice(k * 1600, (k + 1) * 1600).map(Math.fround));
    });
    expect(node.port.posted[0].transfer[0]).toBe(blocks[0].pcm.buffer);
  });

  it("skips resampling at the model rate and reports rms and peak", () => {
    const { Processor } = loadProcessor(16000);
    const node = new Processor({ processorOptions: { modelRate: 16000, blockSamples: 256 } });
    const q = new Float32Array(128).fill(0.5);
    node.process([[q]]);
    node.process([[q]]);
    const [{ m }] = node.port.posted;
    expect(m.rms).toBeCloseTo(0.5, 6);
    expect(m.peak).toBeCloseTo(0.5, 6);
  });

  it("reuses returned buffers, ignores bad ones, and stops on request", () => {
    const { Processor } = loadProcessor(16000);
    const node = new Processor({ processorOptions: { modelRate: 16000, blockSamples: 128 } });
    const back = new Float32Array(128);
    node.port.onmessage({ data: { type: "return", buffer: back.buffer } });
    node.port.onmessage({ data: { type: "return", buffer: new ArrayBuffer(8) } });
    node.process([[new Float32Array(128)]]);
    node.process([[new Float32Array(128)]]);
    expect(node.port.posted[1].m.pcm.buffer).toBe(back.buffer);
    node.port.onmessage({ data: { type: "stop" } });
    expect(node.process([[]])).toBe(false);
  });
});
