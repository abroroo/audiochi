/**
 * The RecordStore contract (03): one suite every backend must pass (memory, IndexedDB).
 * Imported by each backend's test file with a factory for a fresh, empty store.
 */
import { ERROR_CODES } from "../core/errors";
import { prefixRange } from "./keys";

const ev = (id, sessionId, start, cls = "snore") => ({ id, sessionId, start, end: start + 1, cls });

/** @param {string} label @param {() => Promise<any>} make */
export function runRecordStoreContract(label, make) {
  describe(`RecordStore contract: ${label}`, () => {
    let s;
    beforeEach(async () => {
      s = await make();
      await s.open();
    });
    afterEach(() => s.close());

    it("puts, gets and deletes by primary key; get of a missing key is undefined", async () => {
      await s.put("sessions", { id: "a", start: 1, status: "recording", nightOf: "2026-12-10" });
      expect(await s.get("sessions", "a")).toMatchObject({ id: "a", start: 1 });
      expect(await s.get("sessions", "zz")).toBeUndefined();
      await s.delete("sessions", "a");
      expect(await s.get("sessions", "a")).toBeUndefined();
    });

    it("stores clones, not references", async () => {
      const rec = { id: "a", start: 1, tags: ["x"] };
      await s.put("sessions", rec);
      rec.tags.push("y");
      const got = await s.get("sessions", "a");
      got.tags.push("z");
      expect((await s.get("sessions", "a")).tags).toEqual(["x"]);
    });

    it("queries compound indexes in key order with range, limit and reverse", async () => {
      await s.putMany("events", [ev("e3", "s1", 30), ev("e1", "s1", 10), ev("e2", "s2", 5)]);
      await s.put("events", ev("e4", "s1", 20, "cough"));
      const bySession = await s.query("events", { index: "bySession", range: prefixRange(["s1"]) });
      expect(bySession.map((e) => e.id)).toEqual(["e1", "e4", "e3"]);
      const last = await s.query("events", {
        index: "bySession",
        range: prefixRange(["s1"]),
        reverse: true,
        limit: 2,
      });
      expect(last.map((e) => e.id)).toEqual(["e3", "e4"]);
      const coughs = await s.query("events", { index: "byClass", range: prefixRange(["cough"]) });
      expect(coughs.map((e) => e.id)).toEqual(["e4"]);
      expect(await s.count("events", { index: "bySession", range: prefixRange(["s2"]) })).toBe(1);
      expect(await s.keys("events", { range: { lower: "e2" } })).toEqual(["e2", "e3", "e4"]);
    });

    it("uses compound primary keys and ranges over them", async () => {
      await s.putMany("minutes", [
        { sessionId: "s1", t: 120 },
        { sessionId: "s1", t: 60 },
        { sessionId: "s2", t: 60 },
      ]);
      const rows = await s.query("minutes", { range: prefixRange(["s1"]) });
      expect(rows.map((m) => m.t)).toEqual([60, 120]);
      expect(await s.get("minutes", ["s2", 60])).toEqual({ sessionId: "s2", t: 60 });
      const byTime = await s.query("minutes", { index: "byTime", range: { only: 60 } });
      expect(byTime.map((m) => m.sessionId)).toEqual(["s1", "s2"]);
    });

    it("leaves records without an index value out of that index", async () => {
      await s.putMany("clips", [
        { id: "c1", sessionId: "s", start: 1, expiresAt: 100 },
        { id: "c2", sessionId: "s", start: 2, expiresAt: null },
      ]);
      const expiring = await s.query("clips", { index: "byExpiry", range: { upper: 1000 } });
      expect(expiring.map((c) => c.id)).toEqual(["c1"]);
    });

    it("deletes a range through an index and returns the count", async () => {
      await s.putMany("gaps", [ev("g1", "s1", 1), ev("g2", "s1", 2), ev("g3", "s2", 1)]);
      expect(await s.deleteRange("gaps", "bySession", prefixRange(["s1"]))).toBe(2);
      expect(await s.keys("gaps")).toEqual(["g3"]);
      await s.clear("gaps");
      expect(await s.count("gaps")).toBe(0);
    });

    it("patches atomically and rejects a patch of a missing record", async () => {
      await s.put("sessions", { id: "a", start: 1, status: "arming" });
      await Promise.all([
        s.patch("sessions", "a", { status: "recording" }),
        s.patch("sessions", "a", { lastHeartbeatAt: 5 }),
      ]);
      expect(await s.get("sessions", "a")).toEqual({
        id: "a",
        start: 1,
        status: "recording",
        lastHeartbeatAt: 5,
      });
      await expect(s.patch("sessions", "nope", { x: 1 })).rejects.toMatchObject({
        code: ERROR_CODES.NOT_FOUND,
      });
    });

    it("applies a transaction's writes together", async () => {
      const r = await s.tx(["events", "episodes"], "readwrite", (t) => {
        t.put("events", ev("e1", "s", 1));
        t.put("episodes", { id: "p1", sessionId: "s", start: 1 });
        t.delete("events", "missing");
        return "ok";
      });
      expect(r).toBe("ok");
      expect(await s.count("events")).toBe(1);
      expect(await s.count("episodes")).toBe(1);
    });

    it("rejects a record without a key with a storage error", async () => {
      await expect(s.put("sessions", { start: 1 })).rejects.toMatchObject({
        code: ERROR_CODES.STORAGE,
      });
      await expect(
        s.tx(["events"], "readwrite", (t) => {
          t.put("events", ev("ok", "s", 1));
          t.put("events", { start: 2 });
        }),
      ).rejects.toMatchObject({ code: ERROR_CODES.STORAGE });
      expect(await s.count("events")).toBe(0);
    });
  });
}
