/**
 * Pre-night checklist (the "checking" state). Hard failures (unsupported browser, microphone
 * denied) stop here; everything else becomes a warning the start screen shows.
 * Storage-space checks join in M2 (store/quota.js).
 */
import { ERROR_CODES } from "../core/errors";

/**
 * @param {{ platform: any }} deps
 * @returns {Promise<{ ok: true, warnings: string[] } | { ok: false, code: string }>}
 */
export async function runChecks({ platform }) {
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
  return { ok: true, warnings };
}
