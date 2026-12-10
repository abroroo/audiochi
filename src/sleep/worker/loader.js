/**
 * Starts one inference worker and waits for its model: resolves with the model metadata,
 * rejects on an error reply, a crash, a timeout (worker.loadTimeoutMs) or cancel().
 * The client attaches its own message handler only after this resolves.
 */
import { SleepError, ERROR_CODES } from "../core/errors";
import { MSG, checkReply, loadMsg } from "./protocol";

/**
 * @param {{ spawn: () => any, clock: any, urls: object, timeoutMs: number, log?: any }} deps
 * @returns {{ worker: any, ready: Promise<object>, cancel(): void }}
 */
export function loadWorker({ spawn, clock, urls, timeoutMs, log }) {
  const worker = spawn();
  let settle = null;
  const ready = new Promise((resolve, reject) => {
    const timer = clock.setTimeout(
      () => settle(new SleepError(ERROR_CODES.MODEL_LOAD_FAILED, "load timeout")),
      timeoutMs,
    );
    settle = (err, meta) => {
      if (!settle) return;
      clock.clearTimeout(timer);
      settle = null;
      if (err) reject(err);
      else resolve(meta);
    };
  });
  worker.onmessage = ({ data }) => {
    let msg;
    try {
      msg = checkReply(data);
    } catch (err) {
      return log?.warn("worker", err.message);
    }
    if (msg.type === MSG.LOADED) settle?.(null, msg.meta);
    else if (msg.type === MSG.ERROR && msg.id == null)
      settle?.(new SleepError(msg.code, msg.message));
  };
  worker.onerror = (e) =>
    settle?.(new SleepError(ERROR_CODES.WORKER_CRASHED, e?.message || "crash while loading"));
  worker.postMessage(loadMsg(urls));
  return {
    worker,
    ready,
    cancel: () => settle?.(new SleepError(ERROR_CODES.WORKER_TERMINATED, "stopped")),
  };
}
