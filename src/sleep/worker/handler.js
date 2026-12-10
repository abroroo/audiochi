/**
 * The worker's logic without the worker: load the model, run log-mel + ONNX on a window, return
 * logits and the embedding. onnxruntime and fetch are injected so this runs under Jest.
 * Reuses src/ml/logmel.js unchanged, so features match training exactly.
 */
import { createLogMel } from "../../ml/logmel";
import { ERROR_CODES } from "../core/errors";
import { MSG, errorMsg, loadedMsg, resultMsg } from "./protocol";

/**
 * @param {{ loadOrt: (wasmPaths: string) => Promise<any>, fetchImpl: typeof fetch,
 *   now: () => number }} deps
 * @returns {{ handle(msg: any): Promise<{ reply: any, transfer: ArrayBuffer[] }> }}
 */
export function createInferenceHandler({ loadOrt, fetchImpl, now }) {
  let ort = null;
  let session = null;
  let meta = null;
  let logMel = null;
  let hasEmbedding = false;

  async function load(msg) {
    ort = ort || (await loadOrt(msg.ortWasmPaths));
    const res = await fetchImpl(msg.metadataUrl);
    if (!res.ok) throw Object.assign(new Error(`metadata ${res.status}`), { code: "load" });
    meta = await res.json();
    session = await ort.InferenceSession.create(`${msg.modelDir}/${meta.model}`, {
      executionProviders: ["wasm"],
    });
    hasEmbedding = !!session.outputNames?.includes("embedding");
    logMel = createLogMel(meta);
    return { reply: loadedMsg(meta), transfer: [] };
  }

  async function classify(msg) {
    if (!session)
      return { reply: errorMsg(msg.id, ERROR_CODES.MODEL_LOAD_FAILED, "not loaded"), transfer: [] };
    const t0 = now();
    const wave = new Float32Array(msg.buffer);
    const lm = logMel(wave);
    const input = new ort.Tensor("float32", lm.data, [1, 1, lm.frames, meta.nMels]);
    const out = await session.run({ logmel: input });
    const logits = Float32Array.from(out.logits.data);
    const embedding = hasEmbedding ? Float32Array.from(out.embedding.data) : null;
    const reply = resultMsg(msg.id, { logits, embedding, ms: now() - t0, buffer: msg.buffer });
    const transfer = [msg.buffer, logits.buffer];
    if (embedding) transfer.push(embedding.buffer);
    return { reply, transfer };
  }

  return {
    async handle(msg) {
      try {
        if (msg?.type === MSG.LOAD) return await load(msg);
        if (msg?.type === MSG.CLASSIFY) return await classify(msg);
        if (msg?.type === MSG.RELEASE) {
          await session?.release?.();
          session = null;
          return { reply: null, transfer: [] };
        }
        return {
          reply: errorMsg(null, ERROR_CODES.INVALID_MESSAGE, `unknown ${msg?.type}`),
          transfer: [],
        };
      } catch (err) {
        const code =
          msg?.type === MSG.LOAD ? ERROR_CODES.MODEL_LOAD_FAILED : ERROR_CODES.WORKER_CRASHED;
        const id = msg?.type === MSG.CLASSIFY ? msg.id : null;
        // Give the audio buffer back even on failure so the pool does not leak.
        const transfer = msg?.buffer?.byteLength ? [msg.buffer] : [];
        return {
          reply: { ...errorMsg(id, code, String(err?.message || err)), buffer: msg?.buffer },
          transfer,
        };
      }
    },
  };
}
