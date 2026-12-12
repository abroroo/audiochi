/**
 * The storage half of the engine, assembled once: IndexedDB records, repos (with the write
 * batcher), the clip backend (OPFS or IndexedDB, chosen by a probe on first use), quota,
 * retention, and JSON / ZIP export and import. The engine facade wires this to the supervisor.
 */
import { createIdbRecordStore } from "./recordStore.idb";
import { createRepos } from "./repos";
import { lazyClipStore, pickClipStore } from "./clipBackend";
import { createQuota } from "./quota";
import { createRetention } from "./retention";
import { exportJsonChunks, importJson } from "./exportImport";
import { createDataDeletion } from "./deleteData";
import { exportZip, importZip } from "./zipExport";
import { isZip } from "./unzip";

/**
 * @param {{ factory: any, IDBKeyRange: any, persistence: any, clock: any, config: any,
 *   bus: any, log?: any, onVersionChange?: (why: string) => void, recordStore?: any }} deps
 *   recordStore: inject another backend (tests); defaults to IndexedDB
 */
export function createStorage(deps) {
  const { clock, config, bus, log, persistence } = deps;
  const recordStore =
    deps.recordStore ||
    createIdbRecordStore({
      factory: deps.factory,
      IDBKeyRange: deps.IDBKeyRange,
      onVersionChange: deps.onVersionChange,
      log,
    });
  const repos = createRepos({ recordStore, clock, config, bus, log });
  const clipStore = lazyClipStore(() =>
    pickClipStore({ storage: persistence.storage, recordStore, log }),
  );
  const quota = createQuota({ persistence, settings: repos.settings, config, log });
  const retention = createRetention({ repos, clipStore, clock, config, log });
  return {
    recordStore,
    repos,
    clipStore,
    quota,
    retention,
    deletion: createDataDeletion({ recordStore, clipStore, repos }),
    open: () => recordStore.open(),
    /** @returns {AsyncGenerator<string>} the JSON export, in pieces */
    exportJson: () => exportJsonChunks({ recordStore, clock, config }),
    importJson: (data) => importJson({ recordStore, config, data }),
    /** @returns {Promise<{ parts: any[], clips: number }>} a ZIP with the clip WAVs */
    exportZip: () => exportZip({ recordStore, clipStore, clock, config }),
    importZip: (bytes) => importZip({ recordStore, clipStore, config, bytes, now: clock.now() }),
    /** A picked file's bytes: our ZIP export, else JSON text. */
    importBytes: (bytes) =>
      isZip(bytes)
        ? importZip({ recordStore, clipStore, config, bytes, now: clock.now() })
        : importJson({ recordStore, config, data: new TextDecoder().decode(bytes) }),
    async close() {
      await repos.flush();
      repos.dispose();
      recordStore.close();
    },
  };
}
