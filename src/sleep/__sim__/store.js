/**
 * Storage for simulated nights: the real repos (batcher included) over the in-memory
 * RecordStore, plus an in-memory clip store. `recordStore` outlives an engine, like a disk, so a
 * "killed" night can be relaunched on the same data.
 */
import { createRepos } from "../store/repos";
import { createMemoryRecordStore } from "../store/memoryStore";
import { createIdbClipStore } from "../store/clipStore.idb";

/**
 * @param {{ clock: any, config: any, bus: any, recordStore?: any, log?: any }} deps
 */
export function createSimStore({
  clock,
  config,
  bus,
  recordStore = createMemoryRecordStore(),
  log,
}) {
  const repos = createRepos({ recordStore, clock, config, bus, log });
  repos.attach(bus);
  const clipStore = createIdbClipStore({ recordStore });
  return { repos, recordStore, clipStore };
}
