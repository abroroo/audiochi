/** @jest-environment node */
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { createIdbRecordStore } from "./recordStore.idb";
import { runRecordStoreContract } from "./recordStore.contract";
import { MIGRATIONS, schemaFromMigrations } from "./migrations";
import { SCHEMA_V1, STORES } from "./schema";

runRecordStoreContract("IndexedDB", async () =>
  createIdbRecordStore({ factory: new IDBFactory(), IDBKeyRange }),
);

describe("IndexedDB migrations", () => {
  it("v1 creates every store and index of the schema and records the version", async () => {
    const indexedDB = new IDBFactory();
    const s = createIdbRecordStore({ factory: indexedDB, IDBKeyRange });
    await s.open();
    expect(await s.get(STORES.META, "schemaVersion")).toEqual({ key: "schemaVersion", value: 1 });
    s.close();
    const db = await new Promise(
      (res) => (indexedDB.open("audiochi-sleep").onsuccess = (e) => res(e.target.result)),
    );
    expect([...db.objectStoreNames].sort()).toEqual(Object.keys(SCHEMA_V1).sort());
    const tx = db.transaction(["events", "minutes"]);
    expect([...tx.objectStore("events").indexNames].sort()).toEqual(["byClass", "bySession"]);
    expect(tx.objectStore("minutes").keyPath).toEqual(["sessionId", "t"]);
    db.close();
  });

  it("the memory store's schema matches the migrations", () => {
    const derived = schemaFromMigrations();
    for (const [name, def] of Object.entries(SCHEMA_V1)) {
      expect(derived[name]).toEqual({ keyPath: def.keyPath, indexes: def.indexes || {} });
    }
  });

  it("upgrades a v1 database with data: schema step, then the data step exactly once", async () => {
    const indexedDB = new IDBFactory();
    const v1 = createIdbRecordStore({ factory: indexedDB, IDBKeyRange });
    await v1.put("sessions", { id: "s1", start: 1, notes: "old" });
    v1.close();
    const after = jest.fn(async (store) => {
      const rec = await store.get("sessions", "s1");
      await store.put("sessions", { ...rec, notes: rec.notes.toUpperCase() });
    });
    const v2 = {
      version: 2,
      up: (db, tx) => tx.objectStore("sessions").createIndex("byEnd", "end"),
      after,
    };
    const migrations = [...MIGRATIONS, v2];
    const s = createIdbRecordStore({ factory: indexedDB, IDBKeyRange, migrations });
    expect(await s.get("sessions", "s1")).toMatchObject({ notes: "OLD" });
    await s.put("sessions", { id: "s2", start: 2, end: 9 });
    expect((await s.query("sessions", { index: "byEnd" })).map((r) => r.id)).toEqual(["s2"]);
    s.close();
    const again = createIdbRecordStore({ factory: indexedDB, IDBKeyRange, migrations });
    await again.open();
    expect(after).toHaveBeenCalledTimes(1);
    expect(await again.get(STORES.META, "schemaVersion")).toMatchObject({ value: 2 });
    again.close();
  });

  it("closes itself and reports when another window upgrades the database", async () => {
    const indexedDB = new IDBFactory();
    const onVersionChange = jest.fn();
    const s = createIdbRecordStore({ factory: indexedDB, IDBKeyRange, onVersionChange });
    await s.open();
    const v2 = { version: 2, up: () => {} };
    const other = createIdbRecordStore({
      factory: indexedDB,
      IDBKeyRange,
      migrations: [...MIGRATIONS, v2],
    });
    await other.open();
    expect(onVersionChange).toHaveBeenCalledWith("versionchange");
    other.close();
  });
});
