/**
 * Main-thread side of the inference worker. One classify in flight; a newer window replaces a
 * queued one (latest wins, skip counted). No reply within worker.timeoutMs, a crash, or an
 * error reply during load marks the worker failed: it is terminated and restarted with backoff.
 * Requests made while it is down resolve at once as skipped, so audio keeps flowing.
 */
import { SleepError, ERROR_CODES } from "../core/errors";
import { MSG, checkReply, classifyMsg, toClassifyResult } from "./protocol";
import { loadWorker } from "./loader";

/**
 * @param {{ spawn: () => any, clock: any, config: any, log?: any,
 *   onFailed?: (err: SleepError) => void, onRecovered?: () => void }} deps
 */
export function createClassifierClient({ spawn, clock, config, log, onFailed, onRecovered }) {
  const { timeoutMs, restartBackoffMs, loadTimeoutMs } = config.worker;
  let [worker, urls, starting, restartTimer] = [null, null, null, null];
  let [up, disposed, nextId, attempt] = [false, false, 1, 0];
  let inFlight = null; // { id, resolve, timer }: the request the worker is running
  let pending = null; // { window, resolve }: the latest request waiting its turn
  const stats = { sent: 0, results: 0, skipped: 0, failures: 0, restarts: 0 };

  function onMessage(data) {
    let msg = null;
    try {
      msg = checkReply(data);
    } catch (err) {
      log?.warn("worker", err.message);
    }
    if (!msg || !inFlight || msg.id !== inFlight.id) return;
    clock.clearTimeout(inFlight.timer);
    const { resolve } = inFlight;
    inFlight = null;
    if (msg.type === MSG.RESULT) stats.results++;
    else log?.warn("worker", `classify error ${msg.code}: ${msg.message}`);
    resolve(toClassifyResult(msg));
    sendPending();
  }

  async function startWorker() {
    starting = loadWorker({ spawn, clock, urls, timeoutMs: loadTimeoutMs, log });
    worker = starting.worker;
    try {
      const meta = await starting.ready;
      worker.onmessage = (e) => onMessage(e.data);
      worker.onerror = (e) =>
        fail(new SleepError(ERROR_CODES.WORKER_CRASHED, e?.message || "crash"));
      return meta;
    } catch (err) {
      worker?.terminate();
      worker = null;
      throw err;
    } finally {
      starting = null;
    }
  }

  function send(window, resolve) {
    const id = nextId++;
    const timer = clock.setTimeout(
      () => fail(new SleepError(ERROR_CODES.WORKER_TIMEOUT, "no reply")),
      timeoutMs,
    );
    inFlight = { id, resolve, timer };
    stats.sent++;
    worker.postMessage(classifyMsg(id, window.buffer), [window.buffer]);
  }

  function sendPending() {
    if (!pending || !up) return;
    const { window, resolve } = pending;
    pending = null;
    send(window, resolve);
  }

  function stopWorker() {
    clock.clearTimeout(inFlight?.timer);
    inFlight?.resolve({ skipped: true, reason: "down" });
    pending?.resolve({ skipped: true, reason: "down", window: pending.window });
    inFlight = pending = null;
    starting?.cancel();
    worker?.terminate();
    worker = null;
    up = false;
  }

  function fail(err) {
    if (!up || disposed) return;
    stats.failures++;
    log?.error("worker", `${err.code}: ${err.message}`);
    stopWorker();
    onFailed?.(err);
    scheduleRestart();
  }

  function scheduleRestart() {
    const delay = restartBackoffMs[Math.min(attempt, restartBackoffMs.length - 1)];
    attempt++;
    restartTimer = clock.setTimeout(async () => {
      restartTimer = null;
      stats.restarts++;
      try {
        await startWorker();
        if (disposed) return void worker?.terminate();
        up = true;
        attempt = 0;
        onRecovered?.();
      } catch (err) {
        if (disposed) return;
        log?.warn("worker", `restart failed: ${err.message}`);
        scheduleRestart();
      }
    }, delay);
  }

  return {
    /** Start the worker and load the model. Rejects with MODEL_LOAD_FAILED. */
    async load(modelUrls) {
      urls = modelUrls;
      const meta = await startWorker();
      up = true;
      return meta;
    },
    /**
     * @param {Float32Array} window transferred to the worker
     * @returns {Promise<ReturnType<typeof toClassifyResult> | { skipped: true, reason: string }>}
     */
    classify(window) {
      return new Promise((resolve) => {
        if (!up) return resolve({ skipped: true, reason: "down", window });
        if (!inFlight) return send(window, resolve);
        if (pending) {
          stats.skipped++;
          pending.resolve({ skipped: true, reason: "replaced", window: pending.window });
        }
        pending = { window, resolve };
      });
    },
    isUp: () => up,
    stats: () => ({ ...stats }),
    terminate() {
      disposed = true;
      if (restartTimer) clock.clearTimeout(restartTimer);
      stopWorker();
    },
  };
}
