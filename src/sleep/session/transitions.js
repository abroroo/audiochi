/**
 * The supervisor's state table (04), as a pure function:
 *   next(state, event, ctx) → { state, effects[], ctx, ignored }
 * No timers, audio or storage here: the supervisor runs the effects and feeds results back as
 * events. `ctx` carries the config and the machine's small memory (attempts, flags).
 * The rows live in rowsLifecycle.js and rowsFaults.js; unlisted pairs are ignored.
 */
import { SIGNALS as S } from "./names";
import { LIFECYCLE_ROWS } from "./rowsLifecycle";
import { FAULT_ROWS } from "./rowsFaults";

export { backoffMs } from "./rowHelpers";

/** @typedef {{ type: string, [k: string]: any }} Signal */
/** @typedef {{ config: any, attempts: number, storageErrors: number, resuming: boolean,
 *   hidden: boolean, workerDown: boolean }} Ctx */

export const TRANSITION_ROWS = [...LIFECYCLE_ROWS, ...FAULT_ROWS];

/** @returns {Ctx} */
export const initialCtx = (config) => ({
  config,
  attempts: 0,
  storageErrors: 0,
  resuming: false,
  hidden: false,
  workerDown: false,
});

/** Context bookkeeping that applies in every state. */
function remember(ctx, type) {
  if (type === S.HIDDEN) return { ...ctx, hidden: true };
  if (type === S.VISIBLE || type === S.PAGE_SHOW) return { ...ctx, hidden: false };
  if (type === S.WORKER_FAILED) return { ...ctx, workerDown: true };
  if (type === S.WORKER_OK) return { ...ctx, workerDown: false };
  return ctx;
}

/**
 * @param {string} state current state name
 * @param {Signal} event
 * @param {Ctx} ctx
 * @returns {{ state: string, effects: object[], ctx: Ctx, ignored: boolean }}
 */
export function next(state, event, ctx) {
  const base = remember(ctx, event.type);
  for (const [from, types, handler] of TRANSITION_ROWS) {
    if (!from.includes(state) || !types.includes(event.type)) continue;
    const r = handler(state, event, base);
    return { state: r.to, effects: r.effects, ctx: r.ctx || base, ignored: false };
  }
  return { state, effects: [], ctx: base, ignored: true };
}
