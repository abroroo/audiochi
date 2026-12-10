/**
 * Pre-night checklist (the "checking" state). Hard failures (unsupported browser, microphone
 * denied, storage that will not open) stop here; everything else becomes a warning the start
 * screen shows. Low free space warns; very low space turns clips off for the night (06).
 */
import { ERROR_CODES } from "../core/errors";

/** Storage checks: open the database, ask for persistence once, compare free space. */
async function storageChecks(storage, warnings) {
  try {
    await storage.open();
  } catch {
    return { failed: true };
  }
  const persisted = await storage.quota.ensurePersisted().catch(() => null);
  if (persisted === false) warnings.push("notPersisted");
  const q = await storage.quota.check().catch(() => ({ level: "ok" }));
  if (q.level === "low") warnings.push("storageLow");
  if (q.level === "noClips") warnings.push("storageNoClips");
  return { failed: false, clipsOff: q.level === "noClips" };
}

/**
 * @param {{ platform: any, storage?: { open(): Promise<void>, quota: any } }} deps
 * @returns {Promise<{ ok: true, warnings: string[], clipsOff: boolean }
 *   | { ok: false, code: string }>}
 */
export async function runChecks({ platform, storage }) {
  const caps = platform.capabilities;
  if (caps.missing.length) return { ok: false, code: ERROR_CODES.UNSUPPORTED };
  const permission = await platform.micPermission().catch(() => "unknown");
  if (permission === "denied") return { ok: false, code: ERROR_CODES.PERMISSION_DENIED };

  const warnings = [];
  if (!caps.has.wakeLock) warnings.push("noWakeLock");
  const charging = await platform.power.charging().catch(() => null);
  if (charging === false) warnings.push("notCharging");
  if (platform.singleInstance && (await platform.singleInstance.busy())) warnings.push("otherTab");
  if (!caps.has.standalone) warnings.push("notInstalled");
  const s = storage ? await storageChecks(storage, warnings) : { clipsOff: false };
  if (s.failed) return { ok: false, code: ERROR_CODES.STORAGE };
  return { ok: true, warnings, clipsOff: !!s.clipsOff };
}
