/**
 * Messages between the main thread and the inference worker. Requests: load, classify, release.
 * Replies: loaded, result, error. Audio travels as transferable ArrayBuffers in both directions.
 */
import { SleepError, ERROR_CODES } from "../core/errors";

export const MSG = Object.freeze({
  LOAD: "load",
  CLASSIFY: "classify",
  RELEASE: "release",
  LOADED: "loaded",
  RESULT: "result",
  ERROR: "error",
});

/**
 * @param {{ metadataUrl: string, modelDir: string, ortWasmPaths: string }} urls
 */
export const loadMsg = (urls) => ({ type: MSG.LOAD, ...urls });

/** @param {number} id @param {ArrayBuffer} buffer float32 PCM at the model rate */
export const classifyMsg = (id, buffer) => ({ type: MSG.CLASSIFY, id, buffer });

export const releaseMsg = () => ({ type: MSG.RELEASE });

/** @param {object} meta model metadata JSON */
export const loadedMsg = (meta) => ({ type: MSG.LOADED, meta });

/**
 * @param {number} id
 * @param {{ logits: Float32Array, embedding: Float32Array|null, ms: number,
 *   buffer: ArrayBuffer }} r
 */
export const resultMsg = (id, r) => ({ type: MSG.RESULT, id, ...r });

/** @param {number|null} id @param {string} code @param {string} message */
export const errorMsg = (id, code, message) => ({ type: MSG.ERROR, id, code, message });

const isF32 = (v) => Object.prototype.toString.call(v) === "[object Float32Array]";

/**
 * Validate a reply from the worker.
 * @param {any} msg
 * @returns {any} the same message
 * @throws {SleepError} INVALID_MESSAGE
 */
export function checkReply(msg) {
  const bad = (why) => new SleepError(ERROR_CODES.INVALID_MESSAGE, `worker reply: ${why}`);
  if (!msg || typeof msg.type !== "string") throw bad("no type");
  if (msg.type === MSG.LOADED) {
    if (!msg.meta || !Array.isArray(msg.meta.labels)) throw bad("meta without labels");
  } else if (msg.type === MSG.RESULT) {
    if (!Number.isInteger(msg.id) || !isF32(msg.logits)) throw bad("result shape");
    if (msg.embedding !== null && !isF32(msg.embedding)) throw bad("embedding shape");
  } else if (msg.type === MSG.ERROR) {
    if (typeof msg.code !== "string") throw bad("error without code");
  } else {
    throw bad(`unknown type ${msg.type}`);
  }
  return msg;
}

/**
 * What classify() resolves with for a result or error reply.
 * @returns {{ logits: Float32Array, embedding: Float32Array|null, ms: number,
 *   buffer?: ArrayBuffer } | { skipped: true, reason: "error", buffer?: ArrayBuffer }}
 */
export function toClassifyResult(msg) {
  if (msg.type === MSG.RESULT) {
    return { logits: msg.logits, embedding: msg.embedding, ms: msg.ms, buffer: msg.buffer };
  }
  return { skipped: true, reason: "error", buffer: msg.buffer };
}
