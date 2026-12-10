/**
 * IndexedDB ClipStore (06): the fallback when OPFS is missing or fails its probe. Bytes go into
 * the `clipBlobs` store of any RecordStore, as Uint8Array (structured clone of Blobs is not
 * reliable everywhere); read() hands back a Blob like OPFS does.
 */
import { STORES } from "./schema";

/** @typedef {{ backend(): Promise<string>, write(id: string, bytes: Uint8Array): Promise<void>,
 *   read(id: string): Promise<Blob|null>, remove(id: string): Promise<void>,
 *   list(): Promise<string[]>, usage(): Promise<number> }} ClipStore */

const B = STORES.CLIP_BLOBS;

/**
 * @param {{ recordStore: any, BlobImpl?: typeof Blob }} deps
 * @returns {ClipStore}
 */
export function createIdbClipStore({ recordStore, BlobImpl = Blob }) {
  return {
    backend: async () => "idb",
    write: (id, bytes) =>
      recordStore.put(B, { id, size: bytes.byteLength, bytes: new Uint8Array(bytes) }),
    async read(id) {
      const rec = await recordStore.get(B, id);
      return rec ? new BlobImpl([rec.bytes], { type: "audio/wav" }) : null;
    },
    remove: (id) => recordStore.delete(B, id),
    list: () => recordStore.keys(B),
    /** One record in memory at a time, so a large fallback store cannot exhaust memory. */
    async usage() {
      let total = 0;
      for (const id of await recordStore.keys(B))
        total += (await recordStore.get(B, id))?.size || 0;
      return total;
    },
  };
}
