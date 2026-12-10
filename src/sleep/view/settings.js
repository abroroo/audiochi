/**
 * Settings model (07 "Settings"): storage usage text, the retention choices, the delete-all
 * type-to-confirm rule, and the import result sentence.
 */
import { fmtMb } from "./format";

export const RETENTION_CHOICES = Object.freeze([7, 14, 30, 60, 90]);
export const DELETE_WORD = "delete";

/** The type-to-confirm check for "Delete all data". */
export const confirmsDelete = (text) =>
  String(text || "")
    .trim()
    .toLowerCase() === DELETE_WORD;

/** @param {any} info engine.data.storageInfo() */
export function storageRows(info) {
  const used =
    info.usageMb === null
      ? "unknown"
      : `${fmtMb(info.usageMb)}${info.quotaMb ? ` of ${fmtMb(info.quotaMb)}` : ""}`;
  const persisted =
    info.persisted === true
      ? "Persistent: the browser will not clear it"
      : info.persisted === false
        ? "Not persistent: the browser may clear it. Export now and then."
        : "Unknown";
  return [
    { label: "Used on this device", value: used },
    { label: "Clips", value: `${info.clipCount} · ${fmtMb(info.clipMb)}` },
    { label: "Nights", value: String(info.nights) },
    { label: "Storage", value: persisted, tone: info.persisted === false ? "warn" : null },
  ];
}

/** @param {{ imported: number, skipped: number, invalid: number, nights: number }} r */
export function importText(r) {
  const parts = [`Imported ${r.nights} night${r.nights === 1 ? "" : "s"} (${r.imported} records)`];
  if (r.skipped) parts.push(`${r.skipped} already here`);
  if (r.invalid) parts.push(`${r.invalid} unreadable`);
  return `${parts.join(", ")}.`;
}

/** Import errors in plain words. */
export function importError(err) {
  if (err?.code === "importTooNew")
    return "This file was made by a newer version: update the app first.";
  if (err?.code === "importInvalid") return "This is not an audiochi sleep export.";
  return `Import failed: ${err?.message || "unknown error"}`;
}

/** Retention options, including the current one if it is not a preset. */
export function retentionOptions(current) {
  const set = new Set([...RETENTION_CHOICES, current].filter(Number.isInteger));
  return [...set].sort((a, b) => a - b);
}
