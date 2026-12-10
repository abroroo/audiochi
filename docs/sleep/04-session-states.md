# 04 · Session supervisor and states

The supervisor (`session/supervisor.js`) is the only module that changes session state. It is a
table-driven state machine (`session/transitions.js`): a pure function
`next(state, event, context) → { state, effects[] }`. The supervisor runs the effects
(open mic, acquire wake lock, write gap, …) and feeds their outcome back as new events. This
keeps the logic testable without audio or timers.

## Public API

```js
/** @param {{ bus, clock, config, platform, store, makeClassifier, makeCapture }} deps */
createSupervisor(deps) → {
  check(): void,            // run capability + permission + power checks
  start(options): void,     // options: { tags?, plannedEnd?: number }
  pause(): void, resume(): void, stop(reason?): void,
  state(): SessionState,    // { name, sessionId, since, warnings[], gapOpen, stats }
  dispose(): void,
}
```

## States

| State | Meaning | Audio | Wake lock | Gap open |
|---|---|---|---|---|
| `idle` | No session. App open on the start screen. | off | no | — |
| `checking` | Capabilities, permission state, power, storage checks running | off | no | — |
| `ready` | Checks done; warnings may be shown; waiting for Start | off | no | — |
| `arming` | Creating session record, opening mic, building graph, loading model, acquiring wake lock | starting | acquiring | no |
| `recording` | Healthy capture and inference | on | held (or warned) | no |
| `paused` | User paused (e.g. going to the bathroom, talking) | off | held | yes (`paused`) |
| `interrupted` | Audio is not reaching the pipeline | lost | any | yes (cause) |
| `recovering` | Trying to rebuild audio/worker with backoff | rebuilding | re-acquiring | yes |
| `stopping` | Flushing buffers, closing open events, writing session end | draining | releasing | closes |
| `stopped` | Session closed; report can be shown | off | no | — |
| `failed` | Could not arm (permission denied, no model, no storage) | off | no | — |

## Events

| Event | Source |
|---|---|
| `CHECK`, `START`, `PAUSE`, `RESUME`, `STOP` | User commands |
| `CHECKS_DONE {warnings}`, `CHECKS_FAILED {code}` | Effect results |
| `ARMED`, `ARM_FAILED {code}` | Effect results |
| `TRACK_MUTED`, `TRACK_UNMUTED`, `TRACK_ENDED` | `captureSource.onTrackEvent` |
| `CONTEXT_SUSPENDED`, `CONTEXT_INTERRUPTED`, `CONTEXT_RUNNING` | `AudioContext.onstatechange` |
| `HIDDEN`, `VISIBLE`, `PAGE_SHOW`, `PAGE_HIDE` | `document` / `window` |
| `WAKE_LOST`, `WAKE_HELD`, `WAKE_REFUSED` | `keepAwake` |
| `DEVICE_CHANGED` | `captureSource.onDeviceChange` |
| `WATCHDOG_NO_FRAMES`, `WATCHDOG_FLAT` | `session/watchdog.js` |
| `WORKER_FAILED`, `WORKER_OK` | worker client |
| `RECOVERED`, `RECOVERY_FAILED` | recovery effect |
| `STORAGE_FULL`, `STORAGE_ERROR` | repos via bus `store/error` |
| `STORAGE_OK` | batcher via bus `store/ok` (M2) |
| `POWER_CHANGED {charging, level}` | `power` adapter |
| `PLANNED_END`, `MAX_DURATION` | timers |
| `DRAINED` | stopping effect |

## Transitions

| From | Event | To | Effects |
|---|---|---|---|
| `idle`, `stopped`, `failed` | `CHECK` | `checking` | run checks |
| `checking` | `CHECKS_DONE` | `ready` | publish warnings |
| `checking` | `CHECKS_FAILED` | `failed` | show reason (unsupported, denied) |
| `ready` | `START` | `arming` | create session record (`status: "arming"`), open capture, load model, acquire wake lock |
| `arming` | `ARMED` | `recording` | session `status: "recording"`, start heartbeat, start watchdog |
| `arming` | `ARM_FAILED` | `failed` | delete empty session record; release everything |
| `recording` | `PAUSE` | `paused` | open gap `paused`; close open events at pause time; stop capture graph (keep wake lock) |
| `paused` | `RESUME` | `arming`* | *re-arm with the same `sessionId`; gap closes at `ARMED` |
| `recording` | `TRACK_MUTED`, `TRACK_ENDED`, `CONTEXT_SUSPENDED`, `CONTEXT_INTERRUPTED`, `WATCHDOG_NO_FRAMES`, `WATCHDOG_FLAT` | `interrupted` | open gap with cause; close open events at last good frame |
| `recording` | `HIDDEN` | `recording` | warning `hidden`; audio may continue (Android). The watchdog decides if a gap opens |
| `recording` | `DEVICE_CHANGED` | `recovering` | open gap `device`; rebuild graph on new default input |
| `recording` | `WORKER_FAILED` | `recording` | open gap `model` (inference only); restart worker; close gap on `WORKER_OK` |
| `recording` | `WAKE_LOST`, `WAKE_REFUSED` | `recording` | warning; retry acquire on next `VISIBLE` and every `wake.retrySec` |
| `interrupted` | `VISIBLE`, `PAGE_SHOW`, `TRACK_UNMUTED`, `CONTEXT_RUNNING`, backoff timer | `recovering` | `ctx.resume()`; if track ended/still muted → reopen capture; rebuild graph; re-read sample rate |
| `recovering` | `RECOVERED` | `recording` | close gap; reset backoff |
| `recovering` | `RECOVERY_FAILED` | `interrupted` | schedule retry with backoff (`recovery.backoffMs`, cap `recovery.maxBackoffMs`); after `recovery.maxAttempts` wait only for `VISIBLE` |
| `recording`, `paused`, `interrupted`, `recovering` | `STOP`, `PLANNED_END`, `MAX_DURATION` | `stopping` | close open gap/events; flush minute aggregator; flush batches |
| any active | `STORAGE_FULL` | same | warning; clip recording disabled for the night; records keep going (they are tiny) |
| any active | `STORAGE_ERROR` ×N | `stopping` | after `store.maxConsecutiveErrors`, stop safely with `endReason: "storage"` |
| `stopping` | `DRAINED` | `stopped` | session `status: "closed"`, release wake lock, terminate worker, close AudioContext, run retention |
| `recording` | `POWER_CHANGED {charging:false}` | `recording` | warning `notCharging`; if `level < power.stopBelowPct` → `STOP` with `endReason: "battery"` |

Unlisted event/state pairs are ignored and logged at debug level.

As built in M1 (`session/rowsLifecycle.js`, `session/rowsFaults.js`), the table also has:

| From | Event | To | Effects |
|---|---|---|---|
| `arming` (resuming after pause) | `ARM_FAILED` | `interrupted` | warning `resumeFailed`; schedule retry. The session is kept; only a first arm goes to `failed` |
| `recording` | audio-loss events | `interrupted` | also schedules the first retry (`RETRY` after `recovery.backoffMs`): the "backoff timer" needs a start |
| `interrupted` | `RETRY` | `recovering` | the backoff timer's signal |
| `recording` | `VISIBLE` | `recording` | retry the wake lock |
| `recovering` | `RECOVERED` while the worker is down | `recording` | close the audio gap, open a `model` gap |
| `arming` | `STORAGE_ERROR` ×N | `arming` | warning only; stopping needs a running session |
| any active | `STORAGE_OK` | same | reset the consecutive storage-error count (M2: without it, five transient errors spread over a night would stop it) |

- Gap causes: `WATCHDOG_NO_FRAMES` → `hidden` when the page is hidden, else `unknown`;
  `WATCHDOG_FLAT` → `muted`; context events → `suspended`.
- The worker client restarts the worker itself (`worker.restartBackoffMs`); the table only opens
  and closes the `model` gap on `WORKER_FAILED` / `WORKER_OK`.
- The watchdog's clock-jump check writes a closed `suspended` gap directly (no state change).

## Diagram

```
            CHECK            CHECKS_DONE          START
  idle ───────────▶ checking ───────────▶ ready ───────▶ arming ──ARMED──▶ recording ◀──┐
   ▲                   │ CHECKS_FAILED              ARM_FAILED│                 │  │ │     │
   │                   ▼                                      ▼                 │  │ │     │RECOVERED
   │                 failed ◀─────────────────────────────────┘          PAUSE │  │ │     │
   │                                                                          ▼  │ │     │
   │                                                       RESUME ──▶ arming  paused│     │
   │                                                                    audio lost ▼     │
   │                                                                 interrupted ──▶ recovering
   │                                                                      ▲  RECOVERY_FAILED │
   │                                                                      └──────────────────┘
   │        DRAINED                  STOP / PLANNED_END / MAX_DURATION (from any active state)
  stopped ◀──────── stopping ◀────────────────────────────────────────────────────────────
```

## Watchdog (`session/watchdog.js`)

Runs on the clock, not on `requestAnimationFrame` (which stops when hidden).

| Check | Rule | Event |
|---|---|---|
| Frames arriving | No worklet message for `watchdog.noFramesSec` (default 5) | `WATCHDOG_NO_FRAMES` |
| Flat signal | RMS exactly 0 (or below −140 dBFS) for `watchdog.flatSec` (default 20) | `WATCHDOG_FLAT` |
| Inference alive | No worker reply for `worker.timeoutMs` (default 4000) | `WORKER_FAILED` |
| Clock jump | Wall clock vs monotonic differ by > `watchdog.clockJumpSec` (60) | log + gap `suspended` for the jump |

The clock-jump check catches the page being frozen: when it thaws, the monotonic clock may not
have advanced the same way as wall time, so the missed span is recorded as a gap.

## Gaps

```js
/** @typedef {{ id, sessionId, start: number, end: number|null,
 *   cause: "paused"|"muted"|"ended"|"suspended"|"hidden"|"device"|"model"
 *          |"storage"|"killed"|"unknown",
 *   detail?: string }} GapRecord */
```

- A gap opens at the time of the **last good frame**, not the time the event arrived.
- Gaps are written immediately (not batched); `end` is filled when closed.
- Overlapping causes merge into one gap; the first cause wins, later ones go in `detail`.
- Reports subtract gap time from covered time ([08](08-analytics.md)).

## Heartbeat and launch recovery

- While a session is active, the supervisor writes `lastHeartbeatAt` on the session record every
  `session.heartbeatSec` (default 30).
- On every app launch, `session/launchRecovery.js` looks for sessions with
  `status ∈ {"arming","recording"}`:
  - Close it: `end = lastHeartbeatAt`, `endReason: "killed"`, close open gaps at that time.
  - If `now − lastHeartbeatAt < session.resumeWindowMin` (default 90) and it is before
    `session.morningHour` (default 06:00) **on the morning after the session's `nightOf`**, in the
    session's zone, offer **"Continue last night"**: re-open the same session with a gap `killed`
    from `lastHeartbeatAt` to now. (Changed in M2, D21: "local hour before 06:00" alone would
    refuse a kill at 23:30 relaunched at 23:40.)
  - Only the newest session can be offered. The offer is derived from the newest session record
    (closed, `endReason: "killed"`), so a second scan (reload, React dev double effects) still
    shows it.
  - Otherwise show the report with a note "recording stopped unexpectedly at 03:12".
- Open events whose end was never written are closed at their last update time. (As built:
  events are written only when they close, so an open event dies with the page; its audio time
  is inside the killed gap or the lost last batch.)
- As built (M2): `session/launchRecovery.js` has `scan()` and `resume(sessionId)`; the engine
  facade runs `scan()` in `launch()` and `continueNight(id)` = `resume` then
  `supervisor.start({ continueSession: record })` from `ready`. The supervisor arms the existing
  record instead of creating one; a failed re-arm closes it again instead of deleting it. The
  clip policy is re-seeded from the session's saved clips. Up to one batch (`store.batchMs`)
  and the open minute are lost with a killed page.

## Single instance

Two tabs recording at once would double-write. The supervisor takes a Web Lock
(`navigator.locks.request("audiochi-sleep-session", { ifAvailable: true })`) at `arming`. If it
is held, the second tab shows "A night is already being recorded in another window" and stays in
`ready`. Fallback where Web Locks is missing: a `BroadcastChannel` ping plus heartbeat freshness.
