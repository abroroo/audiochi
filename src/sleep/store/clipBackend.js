/**
 * Picks the clip backend once: OPFS when it exists and passes a probe write/read/remove,
 * otherwise IndexedDB blobs (06, 09 "No OPFS"). The probe catches browsers that expose OPFS but
 * fail to write (old Safari without createWritable, private modes).
 */
import { createOpfsClipStore } from "./clipStore.opfs";
import { createIdbClipStore } from "./clipStore.idb";

const PROBE_ID = "__probe";
const PROBE = Uint8Array.from([82, 73, 70, 70]);

/**
 * @param {{ storage?: any, recordStore: any, log?: any }} deps
 * @returns {Promise<import("./clipStore.idb").ClipStore>}
 */
export async function pickClipStore({ storage, recordStore, log }) {
  if (typeof storage?.getDirectory === "function") {
    const opfs = createOpfsClipStore({ storage });
    try {
      await opfs.write(PROBE_ID, PROBE);
      const blob = await opfs.read(PROBE_ID);
      if (!blob || blob.size !== PROBE.length) throw new Error("probe read back wrong size");
      await opfs.remove(PROBE_ID);
      log?.info("store", "clips in OPFS");
      return opfs;
    } catch (err) {
      log?.warn("store", `OPFS probe failed, clips in IndexedDB: ${err?.message}`);
    }
  } else {
    log?.info("store", "no OPFS, clips in IndexedDB");
  }
  return createIdbClipStore({ recordStore });
}

/**
 * A ClipStore whose backend is chosen on first use (the probe is async; the engine is not).
 * @param {() => Promise<import("./clipStore.idb").ClipStore>} pick
 * @returns {import("./clipStore.idb").ClipStore}
 */
export function lazyClipStore(pick) {
  let chosen = null;
  const get = () => (chosen = chosen || pick());
  const call =
    (name) =>
    async (...args) =>
      (await get())[name](...args);
  return Object.fromEntries(
    ["backend", "write", "read", "remove", "list", "usage"].map((n) => [n, call(n)]),
  );
}
