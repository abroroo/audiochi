/**
 * Creates the real inference worker. Kept apart from client.js because `new URL(...,
 * import.meta.url)` is bundler syntax (Turbopack/webpack emit the worker chunk), which Jest
 * cannot evaluate; tests inject a fake spawn instead.
 */

/** @returns {Worker} */
export function spawnInferenceWorker() {
  return new Worker(new URL("./inference.worker.js", import.meta.url), { type: "module" });
}
