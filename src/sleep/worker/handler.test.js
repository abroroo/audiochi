/** @jest-environment node */
import { createInferenceHandler } from "./handler";
import { MSG, checkReply, classifyMsg, loadMsg } from "./protocol";

const META = {
  model: "m.onnx",
  labels: ["a", "b"],
  sampleRate: 16000,
  nFft: 512,
  hop: 160,
  nMels: 64,
  fMin: 50,
  fMax: 8000,
  windowSeconds: 2,
};

function fakeOrt({ embedding = true, failRun = false } = {}) {
  const created = [];
  return {
    created,
    Tensor: class {
      constructor(type, data, dims) {
        Object.assign(this, { type, data, dims });
      }
    },
    InferenceSession: {
      async create(url, opts) {
        created.push({ url, opts });
        return {
          outputNames: embedding ? ["logits", "embedding"] : ["logits"],
          async run({ logmel }) {
            if (failRun) throw new Error("run failed");
            return {
              logits: { data: [logmel.dims[2], 2] },
              embedding: { data: new Float32Array(4) },
            };
          },
          release: jest.fn(),
        };
      },
    },
  };
}

const urls = { metadataUrl: "/meta.json", modelDir: "/models", ortWasmPaths: "/ort/" };
const okFetch = async () => ({ ok: true, json: async () => META });

describe("inference handler", () => {
  it("loads, classifies and returns the buffer", async () => {
    const ort = fakeOrt();
    const loadOrt = jest.fn(async () => ort);
    const h = createInferenceHandler({ loadOrt, fetchImpl: okFetch, now: () => 0 });
    const loaded = await h.handle(loadMsg(urls));
    expect(checkReply(loaded.reply).meta.labels).toEqual(["a", "b"]);
    expect(loadOrt).toHaveBeenCalledWith("/ort/");
    expect(ort.created[0]).toEqual({
      url: "/models/m.onnx",
      opts: { executionProviders: ["wasm"] },
    });

    const buffer = new Float32Array(32000).buffer;
    const { reply, transfer } = await h.handle(classifyMsg(7, buffer));
    checkReply(reply);
    expect(reply.type).toBe(MSG.RESULT);
    expect(reply.id).toBe(7);
    expect(Array.from(reply.logits)).toEqual([201, 2]); // 32000 / 160 + 1 frames
    expect(reply.embedding).toHaveLength(4);
    expect(transfer).toHaveLength(3);
    expect(reply.buffer).toBe(buffer);
  });

  it("works without an embedding output", async () => {
    const h = createInferenceHandler({
      loadOrt: async () => fakeOrt({ embedding: false }),
      fetchImpl: okFetch,
      now: () => 0,
    });
    await h.handle(loadMsg(urls));
    const { reply } = await h.handle(classifyMsg(1, new Float32Array(32000).buffer));
    expect(reply.embedding).toBeNull();
  });

  it("reports load and run failures as error replies, returning the buffer", async () => {
    const bad = createInferenceHandler({
      loadOrt: async () => fakeOrt(),
      fetchImpl: async () => ({ ok: false, status: 404 }),
      now: () => 0,
    });
    const r1 = await bad.handle(loadMsg(urls));
    expect(r1.reply).toMatchObject({ type: "error", id: null, code: "modelLoadFailed" });

    const notLoaded = await bad.handle(classifyMsg(2, new ArrayBuffer(8)));
    expect(notLoaded.reply).toMatchObject({ type: "error", id: 2 });

    const h = createInferenceHandler({
      loadOrt: async () => fakeOrt({ failRun: true }),
      fetchImpl: okFetch,
      now: () => 0,
    });
    await h.handle(loadMsg(urls));
    const buffer = new Float32Array(32000).buffer;
    const r2 = await h.handle(classifyMsg(3, buffer));
    expect(r2.reply).toMatchObject({ type: "error", id: 3, code: "workerCrashed", buffer });
    expect(r2.transfer).toEqual([buffer]);
  });

  it("releases the session and rejects unknown messages", async () => {
    const h = createInferenceHandler({
      loadOrt: async () => fakeOrt(),
      fetchImpl: okFetch,
      now: () => 0,
    });
    await h.handle(loadMsg(urls));
    expect((await h.handle({ type: MSG.RELEASE })).reply).toBeNull();
    expect((await h.handle({ type: "nope" })).reply.code).toBe("invalidMessage");
  });
});

describe("checkReply", () => {
  it("rejects malformed replies", () => {
    expect(() => checkReply(null)).toThrow();
    expect(() => checkReply({ type: "loaded", meta: {} })).toThrow();
    expect(() => checkReply({ type: "result", id: 1, logits: [1] })).toThrow();
    expect(() =>
      checkReply({ type: "result", id: 1, logits: new Float32Array(1), embedding: [] }),
    ).toThrow();
    expect(() => checkReply({ type: "error" })).toThrow();
    expect(() => checkReply({ type: "what" })).toThrow();
  });
});
