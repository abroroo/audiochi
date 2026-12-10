/**
 * Loads the classifier for a session: starts the worker client, checks the model's rate and
 * window against the config, and loads the embedding space (talk detection is off without it).
 */
import { SleepError, ERROR_CODES } from "../core/errors";
import { SIGNALS as S } from "./names";

/**
 * @param {{ deps: any, signal: (type: string, payload?: object) => void }} args
 * @returns {Promise<{ classifier: any, meta: any, space: any }>}
 */
export async function loadModel({ deps, signal }) {
  const { config, log } = deps;
  const classifier = deps.makeClassifier({
    onFailed: (err) => signal(S.WORKER_FAILED, { code: err?.code }),
    onRecovered: () => signal(S.WORKER_OK),
  });
  try {
    const meta = await classifier.load({
      metadataUrl: config.model.metadataUrl,
      modelDir: config.model.dir,
      ortWasmPaths: config.worker.ortWasmPaths,
    });
    if (meta.sampleRate && meta.sampleRate !== config.capture.modelRate) {
      throw new SleepError(ERROR_CODES.MODEL_LOAD_FAILED, "model rate differs from capture rate");
    }
    if (meta.windowSeconds && meta.windowSeconds !== config.detect.windowSec) {
      log?.warn(
        "session",
        `model window ${meta.windowSeconds}s vs config ${config.detect.windowSec}s`,
      );
    }
    const space = deps.loadSpace
      ? await deps.loadSpace().catch((e) => {
          log?.warn("session", `no embedding space, talk detection off: ${e.message}`);
          return null;
        })
      : null;
    return { classifier, meta, space };
  } catch (err) {
    classifier.terminate();
    throw err;
  }
}
