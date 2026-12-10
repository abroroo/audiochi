/** @jest-environment node */
import { createQuota } from "./quota";
import { makeConfig } from "../core/config";

const MB = 1024 * 1024;
function setup({ persisted = false, grant = true, est = null } = {}) {
  const values = new Map();
  const settings = { get: async (k) => values.get(k), set: async (k, v) => void values.set(k, v) };
  const persistence = {
    persisted: jest.fn(async () => persisted),
    persist: jest.fn(async () => grant),
    estimate: async () => est,
  };
  return { q: createQuota({ persistence, settings, config: makeConfig() }), persistence, values };
}

describe("quota", () => {
  it("asks for persistence once and stores the answer", async () => {
    const { q, persistence, values } = setup({ grant: false });
    expect(await q.ensurePersisted()).toBe(false);
    expect(await q.ensurePersisted()).toBe(false);
    expect(persistence.persist).toHaveBeenCalledTimes(1);
    expect(values.get("storage.persisted")).toBe(false);
  });

  it("does not ask when already persisted", async () => {
    const { q, persistence } = setup({ persisted: true });
    expect(await q.ensurePersisted()).toBe(true);
    expect(persistence.persist).not.toHaveBeenCalled();
  });

  it.each([
    [1000, "ok"],
    [150, "low"],
    [40, "noClips"],
  ])("%i MB free → %s", async (free, level) => {
    const { q } = setup({ est: { usage: 10 * MB, quota: (10 + free) * MB } });
    expect(await q.check()).toMatchObject({ known: true, freeMb: free, usageMb: 10, level });
  });

  it("unknown space is not a warning", async () => {
    expect(await setup().q.check()).toMatchObject({ known: false, level: "ok" });
  });
});
