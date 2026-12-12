/**
 * Versioned, append-only migrations (06, "Migrations"). `up` runs inside onupgradeneeded and
 * changes the schema only; `after` runs once after open for data changes and is tracked in
 * meta.migrationsDone. The memory store derives its schema from the same list, so both
 * backends always agree.
 */
import { SCHEMA_V1 } from "./schema";

/** @typedef {{ version: number, up(db: any, tx?: any): void,
 *   after?: (store: any) => Promise<void> }} Migration */

/** Create every store and index of a schema snapshot. */
export function createStores(db, schema) {
  for (const [name, def] of Object.entries(schema)) {
    const os = db.createObjectStore(name, { keyPath: def.keyPath });
    for (const [index, keyPath] of Object.entries(def.indexes || {})) {
      os.createIndex(index, keyPath);
    }
  }
}

/** @type {Migration[]} */
export const MIGRATIONS = [
  { version: 1, up: (db) => createStores(db, SCHEMA_V1) },
  // v2 (D38): MinuteRecord gains an optional `spectrum` (base64 mel levels). No store or
  // index changes, and nothing to rewrite: minutes without it stay valid ("loudness only").
  { version: 2, up: () => {} },
];

/** @returns {number} the schema version the migrations end at */
export const latestVersion = (migrations = MIGRATIONS) =>
  migrations.reduce((v, m) => Math.max(v, m.version), 0);

/**
 * Replay migrations against a recording fake database to learn the resulting schema.
 * @param {Migration[]} [migrations]
 * @returns {Record<string, { keyPath: any, indexes: Record<string, any> }>}
 */
export function schemaFromMigrations(migrations = MIGRATIONS) {
  const stores = {};
  const handle = (name) => ({
    createIndex: (index, keyPath) => void (stores[name].indexes[index] = keyPath),
    deleteIndex: (index) => void delete stores[name].indexes[index],
  });
  const db = {
    createObjectStore(name, { keyPath }) {
      stores[name] = { keyPath, indexes: {} };
      return handle(name);
    },
    deleteObjectStore: (name) => void delete stores[name],
  };
  const tx = { objectStore: handle };
  [...migrations].sort((a, b) => a.version - b.version).forEach((m) => m.up(db, tx));
  return stores;
}
