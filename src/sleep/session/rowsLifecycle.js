/**
 * Transition rows for the normal life of a night (04): checks, arming, pause/resume, stop,
 * drain. Each row: [fromStates, signals, (state, event, ctx) → { to, effects, ctx? }].
 */
import { EFFECTS as E, SIGNALS as S, STATES as T } from "./names";
import { RUNNING, audioBack, backoffMs, drain, fx } from "./rowHelpers";

const END_REASON = { STOP: "user", PLANNED_END: "planned", MAX_DURATION: "maxDuration" };

const armed = (s, e, c) => ({
  to: T.RECORDING,
  ctx: { ...c, resuming: false, attempts: 0 },
  effects: c.resuming
    ? [fx(E.MARK_RECORDING), ...audioBack(c)]
    : [fx(E.MARK_RECORDING), fx(E.START_HEARTBEAT), fx(E.START_WATCHDOG), fx(E.START_TIMERS)],
});

const armFailed = (s, e, c) =>
  c.resuming
    ? {
        to: T.INTERRUPTED,
        ctx: { ...c, resuming: false },
        effects: [
          fx(E.WARN, { code: "resumeFailed", detail: e.code }),
          fx(E.SCHEDULE_RETRY, { delayMs: backoffMs(c.config, 1) }),
        ],
      }
    : {
        to: T.FAILED,
        effects: [fx(E.DELETE_SESSION), fx(E.RELEASE_ALL), fx(E.SHOW_FAILURE, { code: e.code })],
      };

export const LIFECYCLE_ROWS = [
  [
    [T.IDLE, T.STOPPED, T.FAILED],
    [S.CHECK],
    () => ({ to: T.CHECKING, effects: [fx(E.RUN_CHECKS)] }),
  ],
  [
    [T.CHECKING],
    [S.CHECKS_DONE],
    (s, e) => ({ to: T.READY, effects: [fx(E.PUBLISH_WARNINGS, { warnings: e.warnings || [] })] }),
  ],
  [
    [T.CHECKING],
    [S.CHECKS_FAILED],
    (s, e) => ({ to: T.FAILED, effects: [fx(E.SHOW_FAILURE, { code: e.code })] }),
  ],
  [
    [T.READY],
    [S.START],
    (s, e, c) => ({
      to: T.ARMING,
      effects: [fx(E.ARM, { resume: false, options: e.options || {} })],
      ctx: { ...c, resuming: false },
    }),
  ],
  [[T.ARMING], [S.ARMED], armed],
  [[T.ARMING], [S.ARM_FAILED], armFailed],
  [
    [T.RECORDING],
    [S.PAUSE],
    () => ({
      to: T.PAUSED,
      effects: [
        fx(E.OPEN_GAP, { cause: "paused" }),
        fx(E.FLUSH_DETECTION),
        fx(E.STOP_WATCHDOG),
        fx(E.STOP_CAPTURE),
      ],
    }),
  ],
  [
    [T.PAUSED],
    [S.RESUME],
    (s, e, c) => ({
      to: T.ARMING,
      effects: [fx(E.ARM, { resume: true })],
      ctx: { ...c, resuming: true },
    }),
  ],
  [
    RUNNING,
    [S.STOP, S.PLANNED_END, S.MAX_DURATION],
    (s, e) => ({ to: T.STOPPING, effects: drain(END_REASON[e.type]) }),
  ],
  [[T.STOPPING], [S.DRAINED], () => ({ to: T.STOPPED, effects: [fx(E.FINALIZE)] })],
];
