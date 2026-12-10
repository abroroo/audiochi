/** @jest-environment node */
import { createMemoryRecordStore } from "./memoryStore";
import { runRecordStoreContract } from "./recordStore.contract";
import { ERROR_CODES, storeErrorName } from "../core/errors";

runRecordStoreContract("memory", async () => createMemoryRecordStore());

describe("memory store faults", () => {
  it("fails writes with the chosen DOM error name until the fault is cleared", async () => {
    const s = createMemoryRecordStore();
    s.setFault((op, store) => (op === "put" && store === "events" ? "QuotaExceededError" : null));
    const err = await s.put("events", { id: "e", sessionId: "s", start: 1 }).catch((e) => e);
    expect(err.code).toBe(ERROR_CODES.STORAGE_FULL);
    expect(storeErrorName(err)).toBe("QuotaExceededError");
    await s.put("sessions", { id: "a" });
    s.setFault(null);
    await s.put("events", { id: "e", sessionId: "s", start: 1 });
    expect(await s.count("events")).toBe(1);
  });

  it("rejects unknown stores", async () => {
    const s = createMemoryRecordStore();
    await expect(s.get("nope", 1)).rejects.toMatchObject({ code: ERROR_CODES.STORAGE });
  });
});
