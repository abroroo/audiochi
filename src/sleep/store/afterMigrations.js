/**
 * Runs each migration's data step (`after`) exactly once, after the database is open, and
 * records progress in meta ("migrationsDone", "schemaVersion"). Works on any RecordStore.
 */
import { STORES } from "./schema";
import { latestVersion } from "./migrations";

/**
 * @param {any} store an open RecordStore
 * @param {{ version: number, after?: (store: any) => Promise<void> }[]} migrations
 * @returns {Promise<number[]>} versions whose `after` ran now
 */
export async function runAfterMigrations(store, migrations) {
  const doneRec = await store.get(STORES.META, "migrationsDone");
  const finished = new Set(doneRec?.value || []);
  const ran = [];
  for (const m of [...migrations].sort((a, b) => a.version - b.version)) {
    if (!m.after || finished.has(m.version)) continue;
    await m.after(store);
    finished.add(m.version);
    ran.push(m.version);
    await store.put(STORES.META, { key: "migrationsDone", value: [...finished] });
  }
  const version = latestVersion(migrations);
  const cur = await store.get(STORES.META, "schemaVersion");
  if (cur?.value !== version)
    await store.put(STORES.META, { key: "schemaVersion", value: version });
  return ran;
}
