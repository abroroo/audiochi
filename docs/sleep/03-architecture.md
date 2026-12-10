# 03 · Architecture

## Principles

1. **Engine without React.** Everything under `src/sleep/` runs without React and can be tested
   in Node with fakes. React hooks subscribe to the bus and call commands.
2. **Injected dependencies.** Every module that touches time, storage, audio, the worker, the
   network or the platform receives it as an argument. Nothing reads `Date.now()`,
   `indexedDB` or `navigator` directly except the adapters.
3. **Config, not constants.** Every threshold and size comes from the config object (05). The
   config has a version, stored with each session.
4. **Append-only during the night.** The night writes records in small batches. Nothing is
   rewritten until the session closes, so a crash loses at most one batch.
5. **One owner per resource.** The supervisor owns the AudioContext, the worker, the wake lock
   and the session record. Other modules get handles from it.

## Modules

| Module (path under `src/sleep/`) | Responsibility | Depends on |
|---|---|---|
| `core/bus.js` | Typed publish/subscribe, synchronous, no queueing | — |
| `core/clock.js` | `now()`, `monotonic()`, timers; fake clock for tests | — |
| `core/config/*` | Defaults, schema validation, merge with overrides, version | — |
| `core/log.js` | Ring-buffered diagnostics log, persisted with the session | clock |
| `platform/*` | Adapters: capture source, keep-awake, power, storage persistence, capabilities | browser APIs |
| `capture/*` | AudioContext graph, worklet messages, ring buffers, resampling | platform, config |
| `worker/*` | Worker client, message protocol, the worker itself (ORT) | config |
| `detect/*` | Noise floor, SNR gate, label map, smoothing, hysteresis, events, episodes, feedback | config |
| `session/*` | Supervisor state machine, transitions table, watchdog, gaps, launch recovery | all above |
| `store/*` | Storage adapter interface, IndexedDB and OPFS implementations, repos, migrations | platform |
| `clips/*` | Clip selection policy, WAV encoding, clip store writes | capture, store |
| `analytics/*` | Minute aggregation, night report, trends, tag effects, statistics | store (read) |

Folder tree and import rules: [10-code-structure.md](10-code-structure.md).

## Data flow during a night

```
mic ─▶ worklet "sleep-capture" ─┬─▶ modelRing (16 kHz mono) ─▶ every hopSeconds:
                                │      window(2 s) ─▶ noiseFloor ─▶ snrGate ─┬─ below: "quiet" window
                                │                                            └─ above: worker.classify
                                │      ◀── {logits, embedding, ms} ◀─────────┘
                                │      ─▶ labelMap ─▶ smoother ─▶ hysteresis ─▶ eventBuilder
                                │      ─▶ episodes ─▶ bus: event/closed, episode/updated
                                └─▶ clipRing (16 kHz PCM, preRoll + maxClip seconds)
                                       ◀── clipRecorder.capture(event) on event/closed
level meter (per frame RMS) ─▶ minuteAggregator ─▶ bus: minute/closed ─▶ store.minutes
```

## Key interfaces (JSDoc style)

```js
/** Event bus. Handlers run synchronously; errors are caught and published as "log/error". */
/** @typedef {{ on(type, fn): () => void, emit(type, payload): void }} Bus */

/** @typedef {{ now(): number, monotonic(): number,
 *   setTimeout(fn, ms): any, clearTimeout(id): void }} Clock */

/** Platform capture source: web getUserMedia today, a native plugin later. */
/** @typedef {{
 *   open(constraints): Promise<{ stream?: MediaStream, onFrames?: (fn) => void }>,
 *   close(): void,
 *   onTrackEvent(fn: (e: "mute"|"unmute"|"ended") => void): () => void,
 *   onDeviceChange(fn: () => void): () => void }} CaptureSource */

/** @typedef {{ acquire(): Promise<boolean>, release(): Promise<void>,
 *   onLost(fn): () => void, held(): boolean }} KeepAwake */

/** @typedef {{ charging(): Promise<boolean|null>, level(): Promise<number|null>,
 *   onChange(fn): () => void }} Power */

/** Inference worker client. One request in flight; later requests replace queued ones. */
/** @typedef {{ load(modelUrls): Promise<ModelMeta>,
 *   classify(window: Float32Array): Promise<{logits: Float32Array,
 *     embedding: Float32Array|null, ms: number}>,
 *   terminate(): void }} Classifier */

/** Records storage (IndexedDB today; store/memoryStore.js is the in-memory double).
 *  All methods reject with a SleepError (code storage / storageFull / notFound) whose
 *  detail.name keeps the DOM error name. */
/** @typedef {{
 *   open(): Promise<void>, close(): void,
 *   put(store, record): Promise<void>, putMany(store, records): Promise<void>,
 *   get(store, key): Promise<object|undefined>,
 *   query(store, { index, range, limit, reverse }): Promise<object[]>,
 *   keys(store, { index, range, limit, reverse }): Promise<any[]>,   // primary keys
 *   count(store, { index, range }): Promise<number>,
 *   delete(store, key): Promise<void>, deleteRange(store, index, range): Promise<number>,
 *   clear(store): Promise<void>,
 *   patch(store, key, patch): Promise<object>,   // atomic read-merge-write; notFound if missing
 *   tx(stores, mode, fn): Promise<any> }} RecordStore */
// `range` is backend-neutral: { only } or { lower, upper, lowerOpen, upperOpen } (store/keys.js).
// `tx` calls fn(t) synchronously; t has put(store, record) and delete(store, key) only, and
// the writes commit together or not at all.

/** Blob storage for clips (OPFS today, IndexedDB fallback). */
/** @typedef {{ backend(): Promise<"opfs"|"idb">, write(id, bytes: Uint8Array): Promise<void>,
 *   read(id): Promise<Blob|null>, remove(id): Promise<void>,
 *   list(): Promise<string[]>, usage(): Promise<number> }} ClipStore */
```

The supervisor's public API is in [04-session-states.md](04-session-states.md); detection stage
signatures are in [05-audio-and-detection.md](05-audio-and-detection.md).

## Event bus contract

Event types are string constants in `core/events.js`. Payloads are plain objects (cloneable).

| Type | Payload | Emitted by |
|---|---|---|
| `session/state` | `{ from, to, reason, at }` | supervisor |
| `session/warning` | `{ code, detail }` (e.g. `notCharging`, `wakeLockRefused`) | supervisor |
| `capture/level` | `{ dbfs, at }` (throttled to `ui.levelHz`) | capture |
| `detect/window` | `{ at, label, p, snrDb, unknown, quiet }` | pipeline |
| `event/opened` / `event/closed` | `EventRecord` | eventBuilder |
| `episode/updated` | `EpisodeRecord` | episodes |
| `minute/closed` | `MinuteRecord` | minuteAggregator |
| `gap/opened` / `gap/closed` | `GapRecord` | supervisor |
| `clip/saved` / `clip/skipped` | `{ eventId, clipId? , reason? }` | clipRecorder |
| `store/error` | `{ op, store, error }` (`error` = DOM name, e.g. `QuotaExceededError`) | repos, clip recorder |
| `store/ok` | `{ op }` | batcher, after a failed batch finally writes (resets the error count) |
| `log/error` | `{ where, message }` | any |

Rules: the bus never awaits handlers; slow work (storage) is batched by the repos.
No event is emitted per audio frame except `capture/level`, which is throttled.

## Worker boundary

- `worker/inference.worker.js` owns onnxruntime-web and the session. It is created once per
  night and kept alive. Messages are defined in `worker/protocol.js`:
  `load`, `classify`, `release` → `loaded`, `result`, `error`.
- Audio windows are sent as transferable `ArrayBuffer`s from a pool, so no per-window
  allocation crosses the boundary. The worker returns the buffer with the result.
- Back-pressure: at most one `classify` in flight. If the next window is ready while one is
  running, it replaces the pending one and the skip is counted (`stats.windowsSkipped`).
- Worker death (`error` event, or no reply in `worker.timeoutMs`) → supervisor event
  `WORKER_FAILED` → restart worker with backoff; the time without inference is logged as a gap
  with cause `model`.
- The log-mel front end runs inside the worker (reusing `src/ml/logmel.js`), so the UI thread
  only copies PCM.

## Config system

- `core/config/defaults.js` holds every default (table in 05), grouped by area.
- `core/config/schema.js` validates types and ranges; invalid user overrides are dropped with a
  log entry, never crash.
- `core/config/index.js` exports `makeConfig(overrides) → frozen config` with `version`
  (semver string) and a content hash.
- Each session stores `configVersion` and `configHash`, so analytics can tell which rules made
  which numbers. Changing a threshold means a new version.
- User settings (e.g. clip retention, keep talk clips) live in the `settings` store and are
  merged as overrides at session start; they do not change mid-night.

## Adapters

| Adapter | Web implementation | Capacitor implementation (later) |
|---|---|---|
| `captureSource` | `getUserMedia` with AGC, noise suppression and echo cancellation **off** | Native PCM stream plugin |
| `keepAwake` | Screen Wake Lock; optional video fallback flag | Native background audio session / FGS |
| `power` | Battery Status API where present, else `null` | Native battery plugin |
| `persistence` | `navigator.storage.persist()` / `estimate()` | Always persistent |
| `recordStore` | IndexedDB | IndexedDB (same) or SQLite plugin |
| `clipStore` | OPFS, fallback IndexedDB blobs | Filesystem plugin |
| `capabilities` | Feature detection (see 07, capability check) | Fixed true for native |

`platform/index.js` picks implementations once at startup and passes them down. No module
checks the platform itself.

## Reuse from audiochi

| Existing | Reuse as |
|---|---|
| `src/ml/logmel.js`, `src/ml/resample.js` | Inside the worker and the worklet path, unchanged |
| `src/ml/classifier.js` (`softmax`, `energyScore`, `topK`) | Imported by the worker |
| `src/ml/space.js`, `src/ml/fewshot.js` | Feedback prototypes (phase 5) |
| `src/utility/readouts.js` `levelDbfs` | Level meter |
| `public/worklets/pcm-capture.js` | Replaced by `sleep-capture.js` (adds resample + two rings) |
| `useLiveClassifier.js` | **Not reused.** Its logic is React-bound, allocates per run and has no recovery; the sleep engine re-implements it as plain modules. |
