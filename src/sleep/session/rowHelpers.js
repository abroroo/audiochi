/**
 * Small builders shared by the transition rows: effect objects, the drain sequence, the
 * "audio is back" sequence, and the recovery backoff.
 */
import { EFFECTS as E, STATES as T } from "./names";

/** States from which the night can be stopped. */
export const RUNNING = [T.RECORDING, T.PAUSED, T.INTERRUPTED, T.RECOVERING];

/** @returns {{ type: string }} an effect */
export const fx = (type, extra) => ({ type, ...extra });

/** Exponential backoff for recovery attempt n (1-based), capped. */
export function backoffMs(config, n) {
  const { backoffMs: base, maxBackoffMs } = config.recovery;
  return Math.min(base * 2 ** Math.max(0, n - 1), maxBackoffMs);
}

/** Effects that stop a night: no more retries or watchdog, then drain with a reason. */
export const drain = (endReason) => [
  fx(E.CANCEL_RETRY),
  fx(E.STOP_WATCHDOG),
  fx(E.DRAIN, { endReason }),
];

/** Effects when audio flows again; a dead worker keeps a model gap open. */
export const audioBack = (ctx) => [
  fx(E.CLOSE_GAP),
  fx(E.START_WATCHDOG),
  ...(ctx.workerDown ? [fx(E.OPEN_GAP, { cause: "model" })] : []),
];
