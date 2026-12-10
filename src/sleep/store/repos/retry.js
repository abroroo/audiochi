/**
 * Immediate writes (sessions, gaps, clips) are retried once before failing (06, "On write
 * failure: retry once"). A missing record is not retried: it will not appear by waiting.
 */
import { ERROR_CODES } from "../../core/errors";

/**
 * @template T
 * @param {() => Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function retryOnce(fn) {
  try {
    return await fn();
  } catch (err) {
    if (err?.code === ERROR_CODES.NOT_FOUND) throw err;
    return fn();
  }
}
