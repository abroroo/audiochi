/**
 * Keeps windows in cut order while the model answers asynchronously: a window is processed
 * only when it and every earlier window are done. `cancel()` (a gap or pause) drops pending
 * windows; their late results are ignored and their buffers go back to the pool.
 */

/**
 * @param {{ classify: (pcm: Float32Array) => Promise<any>, release: (result: any) => void,
 *   process: (entry: { cut: any, result: any }) => void, log?: any }} deps
 */
export function createWindowQueue({ classify, release, process, log }) {
  let queue = [];
  let epoch = 0;

  function drain() {
    while (queue.length && queue[0].done) process(queue.shift());
  }

  function settle(entry, myEpoch, result) {
    if (myEpoch !== epoch) return release(result);
    entry.result = result;
    entry.done = true;
    drain();
  }

  return {
    /** Add a cut window; classify it when the gate said so. */
    push(cut) {
      const entry = { cut, done: !cut.classify, result: null };
      queue.push(entry);
      if (!cut.classify) return drain();
      const myEpoch = epoch;
      classify(cut.pcm).then(
        (r) => settle(entry, myEpoch, r),
        (err) => {
          log?.warn("pipeline", `classify failed: ${err?.message}`);
          settle(entry, myEpoch, { skipped: true, reason: "error", window: cut.pcm });
        },
      );
    },
    cancel() {
      epoch++;
      queue.forEach((e) => e.done && release(e.result));
      queue = [];
    },
    size: () => queue.length,
  };
}
