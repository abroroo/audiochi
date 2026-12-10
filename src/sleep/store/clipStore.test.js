/** @jest-environment node */
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { runClipStoreContract } from "./clipStore.contract";
import { createOpfsClipStore } from "./clipStore.opfs";
import { createIdbClipStore } from "./clipStore.idb";
import { createIdbRecordStore } from "./recordStore.idb";
import { createMemoryRecordStore } from "./memoryStore";
import { lazyClipStore, pickClipStore } from "./clipBackend";
import { createFakeOpfs } from "./__fixtures__/fakeOpfs";
import { ERROR_CODES } from "../core/errors";

runClipStoreContract("OPFS (fake)", async () => createOpfsClipStore({ storage: createFakeOpfs() }));
runClipStoreContract("IndexedDB blobs", async () =>
  createIdbClipStore({
    recordStore: createIdbRecordStore({ factory: new IDBFactory(), IDBKeyRange }),
  }),
);
runClipStoreContract("memory blobs", async () =>
  createIdbClipStore({ recordStore: createMemoryRecordStore() }),
);

describe("clip backend probe and fallback", () => {
  const log = { info: jest.fn(), warn: jest.fn() };
  const recordStore = createMemoryRecordStore();

  it("uses OPFS when the probe passes, leaving no probe file", async () => {
    const storage = createFakeOpfs();
    const s = await pickClipStore({ storage, recordStore, log });
    expect(await s.backend()).toBe("opfs");
    expect(await s.list()).toEqual([]);
  });

  it("falls back to IndexedDB when OPFS is missing or the probe write fails", async () => {
    expect(await (await pickClipStore({ storage: {}, recordStore, log })).backend()).toBe("idb");
    const storage = createFakeOpfs();
    storage.files.failWrites = "NotAllowedError";
    expect(await (await pickClipStore({ storage, recordStore, log })).backend()).toBe("idb");
    expect(log.warn).toHaveBeenCalledWith("store", expect.stringMatching(/OPFS probe failed/));
  });

  it("OPFS write failures keep their DOM name (QuotaExceededError → storage full)", async () => {
    const storage = createFakeOpfs();
    const s = createOpfsClipStore({ storage });
    storage.files.failWrites = "QuotaExceededError";
    await expect(s.write("x", Uint8Array.from([1]))).rejects.toMatchObject({
      code: ERROR_CODES.STORAGE_FULL,
    });
  });

  it("lazyClipStore picks once on first use", async () => {
    const pick = jest.fn(async () => createIdbClipStore({ recordStore }));
    const s = lazyClipStore(pick);
    await s.write("clp_z", Uint8Array.from([1]));
    expect(await s.backend()).toBe("idb");
    expect(pick).toHaveBeenCalledTimes(1);
  });
});
