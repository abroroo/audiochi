/**
 * Queued, batched writes (06, "Write path and batching"). Events, episodes, minutes and logs
 * are queued and written in one transaction every store.batchMs or at store.batchMax records.
 * A record queued twice (an episode updated again) is written once. A failed batch is retried
 * once; then it goes back on the queue (capped at store.maxQueue) and the failure is reported.
 */
import { keyOf, keyString } from "./keys";

/**
 * @param {{ recordStore: any, clock: any, config: any, keyPaths: Record<string, any>,
 *   onError: (err: unknown, stores: string[]) => void, onRecovered?: () => void, log?: any }} deps
 * @returns {{ add(store: string, record: object): void,
 *   patch(store: string, key: any, patch: object): boolean, flush(): Promise<void>,
 *   pending(): number, drop(): number, stop(): void }}
 */
export function createBatcher(deps) {
  const { recordStore, clock, config, keyPaths, onError, onRecovered = () => {}, log } = deps;
  const { batchMs, batchMax, maxQueue } = config.store;
  /** @type {Map<string, Map<string, object>>} store → key → record */
  let queue = new Map();
  let size = 0;
  let timer = null;
  let chain = Promise.resolve();
  let failing = false;

  function enqueue(store, k, record, { keepNewer = false } = {}) {
    if (!queue.has(store)) queue.set(store, new Map());
    const m = queue.get(store);
    if (m.has(k) && keepNewer) return;
    if (!m.has(k)) size++;
    m.set(k, record);
  }

  function schedule() {
    if (timer !== null || size === 0) return;
    timer = clock.setTimeout(() => {
      timer = null;
      flush();
    }, batchMs);
  }

  function write(batch) {
    return recordStore.tx([...batch.keys()], "readwrite", (t) => {
      for (const [store, m] of batch) for (const rec of m.values()) t.put(store, rec);
    });
  }

  function requeue(batch) {
    for (const [store, m] of batch)
      for (const [k, rec] of m) enqueue(store, k, rec, { keepNewer: true });
    let dropped = 0;
    for (const m of queue.values()) {
      for (const k of m.keys()) {
        if (size <= maxQueue) break;
        m.delete(k);
        size--;
        dropped++;
      }
    }
    if (dropped) log?.warn("store", `write queue full: dropped ${dropped} records`);
  }

  async function writeOnce() {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    if (size === 0) return;
    const batch = queue;
    queue = new Map();
    size = 0;
    try {
      await write(batch).catch(() => write(batch));
      if (failing) onRecovered();
      failing = false;
    } catch (err) {
      failing = true;
      requeue(batch);
      onError(err, [...batch.keys()]);
      schedule();
    }
  }

  function flush() {
    chain = chain.then(writeOnce).catch((err) => log?.error("store", `flush: ${err?.message}`));
    return chain;
  }

  return {
    add(store, record) {
      enqueue(store, keyString(keyOf(record, keyPaths[store])), record);
      if (size >= batchMax) flush();
      else schedule();
    },
    /** Merge `patch` into a record still waiting in the queue. @returns {boolean} found */
    patch(store, key, patch) {
      const m = queue.get(store);
      const k = keyString(key);
      if (!m?.has(k)) return false;
      m.set(k, { ...m.get(k), ...patch });
      return true;
    },
    flush,
    pending: () => size,
    /** Forget everything queued (a killed page loses its last batch). @returns {number} */
    drop() {
      const n = size;
      queue = new Map();
      size = 0;
      return n;
    },
    stop() {
      if (timer !== null) clock.clearTimeout(timer);
      timer = null;
    },
  };
}
