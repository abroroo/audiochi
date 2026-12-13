/**
 * Typed errors. Every failure carries a stable `code` so the supervisor and the UI can react to
 * the cause (permission denied vs no model vs storage) without parsing messages.
 */

export const ERROR_CODES = Object.freeze({
  UNSUPPORTED: "unsupported",
  PERMISSION_DENIED: "permissionDenied",
  NO_INPUT: "noInput",
  CAPTURE_FAILED: "captureFailed",
  MODEL_LOAD_FAILED: "modelLoadFailed",
  WORKER_TIMEOUT: "workerTimeout",
  WORKER_CRASHED: "workerCrashed",
  WORKER_TERMINATED: "workerTerminated",
  STORAGE: "storage",
  STORAGE_FULL: "storageFull",
  STORAGE_BLOCKED: "storageBlocked",
  NOT_FOUND: "notFound",
  IMPORT_INVALID: "importInvalid",
  IMPORT_TOO_NEW: "importTooNew",
  TAG_INVALID: "tagInvalid",
  PERSON_INVALID: "personInvalid",
  OTHER_INSTANCE: "otherInstance",
  INVALID_CONFIG: "invalidConfig",
  INVALID_MESSAGE: "invalidMessage",
});

export class SleepError extends Error {
  /**
   * @param {string} code one of ERROR_CODES
   * @param {string} [message]
   * @param {{ cause?: unknown, detail?: any }} [extra]
   */
  constructor(code, message = code, { cause, detail } = {}) {
    super(message);
    this.name = "SleepError";
    this.code = code;
    if (cause !== undefined) this.cause = cause;
    if (detail !== undefined) this.detail = detail;
  }
}

/**
 * Wrap anything thrown into a SleepError, keeping an existing code.
 * @param {unknown} err
 * @param {string} fallbackCode
 * @returns {SleepError}
 */
export function toSleepError(err, fallbackCode) {
  if (err instanceof SleepError) return err;
  const message = err instanceof Error ? err.message : String(err);
  return new SleepError(fallbackCode, message, { cause: err });
}

/**
 * Map a getUserMedia DOMException name to an error code.
 * @param {unknown} err
 * @returns {string}
 */
export function micErrorCode(err) {
  const name = err && typeof err === "object" ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return ERROR_CODES.PERMISSION_DENIED;
  if (name === "NotFoundError" || name === "OverconstrainedError") return ERROR_CODES.NO_INPUT;
  return ERROR_CODES.CAPTURE_FAILED;
}

/**
 * Wrap a storage failure (DOMException or other) into a SleepError that keeps the DOM name in
 * `detail.name`, so "store/error" can tell a full disk (QuotaExceededError) from other faults.
 * @param {unknown} err
 * @param {{ op: string, store: string }} where
 * @returns {SleepError}
 */
export function toStoreError(err, { op, store }) {
  if (err instanceof SleepError) return err;
  const name = (err && typeof err === "object" && err.name) || "Error";
  const code = name === "QuotaExceededError" ? ERROR_CODES.STORAGE_FULL : ERROR_CODES.STORAGE;
  const message = err instanceof Error ? err.message : String(err);
  return new SleepError(code, `${op} ${store}: ${message}`, { cause: err, detail: { name } });
}

/** DOM-style name of a storage error ("QuotaExceededError", ...), for "store/error" payloads. */
export function storeErrorName(err) {
  return err?.detail?.name || err?.name || String(err);
}
