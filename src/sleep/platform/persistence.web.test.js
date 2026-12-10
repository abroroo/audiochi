/** @jest-environment node */
import { createWebPersistence } from "./persistence.web";

describe("web persistence", () => {
  it("wraps StorageManager", async () => {
    const storage = {
      persisted: async () => false,
      persist: async () => true,
      estimate: async () => ({ usage: 5, quota: 100 }),
    };
    const p = createWebPersistence({ nav: { storage } });
    expect(await p.persisted()).toBe(false);
    expect(await p.persist()).toBe(true);
    expect(await p.estimate()).toEqual({ usage: 5, quota: 100 });
    expect(p.storage).toBe(storage);
  });

  it("returns null for everything when storage is missing or partial", async () => {
    const p = createWebPersistence({ nav: {} });
    expect(await p.persisted()).toBeNull();
    expect(await p.persist()).toBeNull();
    expect(await p.estimate()).toBeNull();
    const q = createWebPersistence({ nav: { storage: { estimate: async () => ({}) } } });
    expect(await q.estimate()).toBeNull();
  });
});
