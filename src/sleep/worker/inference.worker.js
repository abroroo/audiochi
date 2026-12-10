/**
 * Inference Web Worker entry. Owns onnxruntime-web (single-threaded wasm, loaded from our own
 * origin so a night works offline) and answers protocol messages through the handler.
 */
import { createInferenceHandler } from "./handler";

async function loadOrt(wasmPaths) {
  const ort = await import("onnxruntime-web/wasm");
  ort.env.wasm.wasmPaths = wasmPaths;
  ort.env.wasm.numThreads = 1; // threads need cross-origin isolation, which the app skips
  return ort;
}

const handler = createInferenceHandler({
  loadOrt,
  fetchImpl: (url) => fetch(url),
  now: () => performance.now(),
});

self.onmessage = async ({ data }) => {
  const { reply, transfer } = await handler.handle(data);
  if (reply) self.postMessage(reply, transfer);
};
