/**
 * JSON export and import of every record (06, "Export and import"). Export streams store by
 * store in key-ordered pages, so a year of nights never becomes one giant array in memory.
 * Import validates the format, refuses newer versions, skips existing ids and invalid records,
 * and reports counts. Clips are not in the JSON export, so imported events lose their clip
 * links, unless a ZIP import (zipExport.js) brought the clips along.
 */
import { ERROR_CODES, SleepError } from "../core/errors";
import { EXPORT_STORES, STORES } from "./schema";
import { latestVersion, schemaFromMigrations } from "./migrations";
import { keyOf, keyString } from "./keys";
import { isValid } from "./validate";

export const FORMAT = "audiochi-sleep";
export const FORMAT_VERSION = 1;

/** Record-level upgrades from older export formats: { from, up(doc) → doc }. None yet. */
export const RECORD_MIGRATIONS = [];

const keyPaths = () =>
  Object.fromEntries(Object.entries(schemaFromMigrations()).map(([n, d]) => [n, d.keyPath]));

/**
 * @param {{ recordStore: any, clock: any, config: any, stores?: string[] }} deps
 *   stores: the ZIP export adds clip records
 * @returns {AsyncGenerator<string>} pieces of one JSON document
 */
export async function* exportJsonChunks({ recordStore, clock, config, stores = EXPORT_STORES }) {
  const paths = keyPaths();
  const size = config.store.exportPageSize;
  yield (
    `{"format":"${FORMAT}","formatVersion":${FORMAT_VERSION},` +
    `"exportedAt":${clock.now()},"schemaVersion":${latestVersion()}`
  );
  for (const store of stores) {
    yield `,"${store}":[`;
    let after;
    let first = true;
    for (;;) {
      const range = after === undefined ? undefined : { lower: after, lowerOpen: true };
      const page = await recordStore.query(store, { range, limit: size });
      if (page.length) yield (first ? "" : ",") + page.map((r) => JSON.stringify(r)).join(",");
      first = first && !page.length;
      if (page.length < size) break;
      after = keyOf(page[page.length - 1], paths[store]);
    }
    yield "]";
  }
  yield "}";
}

/** @returns {Promise<string>} the whole export as one string (tests, small data sets) */
export async function exportJson(deps) {
  const parts = [];
  for await (const chunk of exportJsonChunks(deps)) parts.push(chunk);
  return parts.join("");
}

export function parse(data) {
  let doc;
  try {
    doc = typeof data === "string" ? JSON.parse(data) : data;
  } catch (err) {
    throw new SleepError(ERROR_CODES.IMPORT_INVALID, "not JSON", { cause: err });
  }
  if (doc?.format !== FORMAT || !Number.isInteger(doc.formatVersion)) {
    throw new SleepError(ERROR_CODES.IMPORT_INVALID, "not an audiochi sleep export");
  }
  if (doc.formatVersion > FORMAT_VERSION) {
    throw new SleepError(ERROR_CODES.IMPORT_TOO_NEW, "made by a newer app: update the app first");
  }
  return RECORD_MIGRATIONS.filter((m) => m.from >= doc.formatVersion).reduce(
    (d, m) => m.up(d),
    doc,
  );
}

/**
 * @param {{ recordStore: any, config: any, data: string|object, clipIds?: Set<string>,
 *   parsed?: boolean }} input  clipIds: clips on this device after a ZIP import (events keep
 *   links to those only); parsed: `data` already went through parse()
 * @returns {Promise<{ imported: Record<string, number>, skipped: Record<string, number>,
 *   invalid: Record<string, number> }>}
 */
export async function importJson(input) {
  const { recordStore, config, data, clipIds = new Set(), parsed = false } = input;
  const doc = parsed ? data : parse(data);
  const link = (e) => ({ ...e, clipId: clipIds.has(e.clipId) ? e.clipId : null });
  const paths = keyPaths();
  const report = { imported: {}, skipped: {}, invalid: {} };
  for (const store of EXPORT_STORES) {
    const rows = Array.isArray(doc[store]) ? doc[store] : [];
    const seen = new Set((await recordStore.keys(store)).map(keyString));
    const fresh = [];
    let invalid = 0;
    for (const row of rows) {
      const key = isValid(store, row) ? keyOf(row, paths[store]) : undefined;
      if (key === undefined) invalid++;
      else if (!seen.has(keyString(key))) {
        seen.add(keyString(key));
        fresh.push(store === STORES.EVENTS ? link(row) : row);
      }
    }
    for (let i = 0; i < fresh.length; i += config.store.exportPageSize) {
      await recordStore.putMany(store, fresh.slice(i, i + config.store.exportPageSize));
    }
    report.imported[store] = fresh.length;
    report.invalid[store] = invalid;
    report.skipped[store] = rows.length - fresh.length - invalid;
  }
  return report;
}
