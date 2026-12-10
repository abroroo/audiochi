/**
 * The ClipStore contract (03): every clip backend (OPFS, IndexedDB blobs) must pass it.
 */

const bytes = (...xs) => Uint8Array.from(xs);
const text = async (blob) => [...new Uint8Array(await blob.arrayBuffer())];

/** @param {string} label @param {() => Promise<any>} make */
export function runClipStoreContract(label, make) {
  describe(`ClipStore contract: ${label}`, () => {
    let s;
    beforeEach(async () => {
      s = await make();
    });

    it("writes, reads back as a Blob, lists and removes", async () => {
      await s.write("clp_a", bytes(1, 2, 3));
      await s.write("clp_b", bytes(4));
      const blob = await s.read("clp_a");
      expect(blob.size).toBe(3);
      expect(await text(blob)).toEqual([1, 2, 3]);
      expect((await s.list()).sort()).toEqual(["clp_a", "clp_b"]);
      expect(await s.usage()).toBe(4);
      await s.remove("clp_a");
      expect(await s.read("clp_a")).toBeNull();
      expect(await s.list()).toEqual(["clp_b"]);
    });

    it("overwrites an id; missing reads are null; removing a missing id is fine", async () => {
      await s.write("clp_a", bytes(1, 2, 3));
      await s.write("clp_a", bytes(9));
      expect(await text(await s.read("clp_a"))).toEqual([9]);
      expect(await s.read("nope")).toBeNull();
      await expect(s.remove("nope")).resolves.toBeUndefined();
      expect(["opfs", "idb"]).toContain(await s.backend());
    });

    it("keeps its own copy of the bytes", async () => {
      const b = bytes(1, 2);
      await s.write("clp_a", b);
      b[0] = 7;
      expect(await text(await s.read("clp_a"))).toEqual([1, 2]);
    });
  });
}
