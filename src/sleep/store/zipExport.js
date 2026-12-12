/**
 * ZIP export and import (06 "Export and import", phase 4): `export.json` (every record plus
 * the clip records) and `clips/<clipId>.wav` for each clip still on the device. Import writes
 * the clip files first, then the records, so events keep their clip links. Clips that are
 * already here, expired (and not starred) or missing their file are skipped.
 */
import { ERROR_CODES, SleepError } from "../core/errors";
import { EXPORT_STORES, STORES } from "./schema";
import { exportJsonChunks, importJson, parse } from "./exportImport";
import { isValid } from "./validate";
import { createZipWriter, crc32 } from "./zip";
import { readZip } from "./unzip";

export const ZIP_JSON = "export.json";
const clipPath = (id) => `clips/${id}.wav`;

/**
 * @param {{ recordStore: any, clipStore: any, clock: any, config: any }} deps
 * @returns {Promise<{ parts: (Uint8Array|Blob)[], clips: number }>} parts of one ZIP file
 */
export async function exportZip({ recordStore, clipStore, clock, config }) {
  const zip = createZipWriter({ now: clock.now() });
  const enc = new TextEncoder();
  const chunks = [];
  let crc = 0;
  let size = 0;
  const stores = [...EXPORT_STORES, STORES.CLIPS];
  for await (const piece of exportJsonChunks({ recordStore, clock, config, stores })) {
    const b = enc.encode(piece);
    crc = crc32(b, crc);
    size += b.length;
    chunks.push(b);
  }
  const parts = [zip.header(ZIP_JSON, size, crc), ...chunks];
  let clips = 0;
  for (const rec of await recordStore.query(STORES.CLIPS)) {
    const blob = await clipStore.read(rec.id);
    if (!blob) continue; // a record whose file is gone: retention will clean it up
    const bytes = new Uint8Array(await blob.arrayBuffer());
    parts.push(zip.header(clipPath(rec.id), bytes.length, crc32(bytes)), blob);
    clips++;
  }
  parts.push(zip.finish());
  return { parts, clips };
}

/**
 * @param {{ recordStore: any, clipStore: any, config: any, bytes: Uint8Array, now: number }} i
 * @returns {Promise<any>} importJson's report, with clips counted
 */
export async function importZip({ recordStore, clipStore, config, bytes, now }) {
  const files = readZip(bytes);
  const json = files.get(ZIP_JSON);
  if (!json) throw new SleepError(ERROR_CODES.IMPORT_INVALID, "zip without export.json");
  const doc = parse(new TextDecoder().decode(json)); // checks the format before any write
  const here = new Set(await recordStore.keys(STORES.CLIPS));
  const rows = Array.isArray(doc.clips) ? doc.clips : [];
  const backend = await clipStore.backend();
  const fresh = [];
  let invalid = 0;
  for (const c of rows) {
    const file = isValid(STORES.CLIPS, c) && files.get(clipPath(c.id));
    if (!file) invalid++;
    else if (!here.has(c.id) && (c.starred || !(c.expiresAt < now))) {
      await clipStore.write(c.id, file);
      fresh.push({ ...c, backend, bytes: file.length });
      here.add(c.id);
    }
  }
  if (fresh.length) await recordStore.putMany(STORES.CLIPS, fresh);
  const report = await importJson({ recordStore, config, data: doc, clipIds: here, parsed: true });
  report.imported.clips = fresh.length;
  report.invalid.clips = invalid;
  report.skipped.clips = rows.length - fresh.length - invalid;
  return report;
}
