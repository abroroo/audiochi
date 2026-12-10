/**
 * OPFS ClipStore (06): one WAV file per clip in /sleep-clips/<clipId>.wav, kept out of
 * IndexedDB's structured clone. The StorageManager is injected (navigator.storage).
 */
import { toStoreError } from "../core/errors";
import { CLIP_DIR } from "./schema";

const EXT = ".wav";
const notFound = (err) => err?.name === "NotFoundError";

/**
 * @param {{ storage: { getDirectory(): Promise<any> }, dir?: string }} deps
 * @returns {import("./clipStore.idb").ClipStore}
 */
export function createOpfsClipStore({ storage, dir = CLIP_DIR }) {
  let folder = null;
  const open = async () => {
    if (!folder)
      folder = await (await storage.getDirectory()).getDirectoryHandle(dir, { create: true });
    return folder;
  };
  const wrap =
    (op, fn) =>
    async (...args) => {
      try {
        return await fn(...args);
      } catch (err) {
        throw toStoreError(err, { op, store: "opfs" });
      }
    };

  async function names() {
    const out = [];
    for await (const name of (await open()).keys()) if (name.endsWith(EXT)) out.push(name);
    return out;
  }

  return {
    backend: async () => "opfs",
    write: wrap("write", async (id, bytes) => {
      const handle = await (await open()).getFileHandle(id + EXT, { create: true });
      const w = await handle.createWritable();
      try {
        await w.write(bytes);
        await w.close();
      } catch (err) {
        await w.abort?.().catch(() => {});
        throw err;
      }
    }),
    read: wrap("read", async (id) => {
      try {
        return await (await (await open()).getFileHandle(id + EXT)).getFile();
      } catch (err) {
        if (notFound(err)) return null;
        throw err;
      }
    }),
    remove: wrap("remove", async (id) => {
      try {
        await (await open()).removeEntry(id + EXT);
      } catch (err) {
        if (!notFound(err)) throw err;
      }
    }),
    list: wrap("list", async () => (await names()).map((n) => n.slice(0, -EXT.length))),
    usage: wrap("usage", async () => {
      let total = 0;
      for (const n of await names())
        total += (await (await (await open()).getFileHandle(n)).getFile()).size;
      return total;
    }),
  };
}
