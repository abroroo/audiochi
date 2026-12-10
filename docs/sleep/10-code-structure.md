# 10 · Code structure

## Conventions

- Plain JavaScript (`.js` / `.jsx`) with JSDoc types, matching the repo. No TypeScript.
- One responsibility per file. Target ≤ 150 lines per file, ≤ 100 characters per line.
  Prettier `printWidth: 100` for `src/sleep/**` and `src/components/sleep/**`.
- Pure modules with injected dependencies (`clock`, `config`, `store`, `bus`, `platform`,
  `fetchImpl`, `ort`). No module-level mutable state; factories return objects
  (`createX(deps) → api`).
- Every exported function has a JSDoc block with `@param` / `@returns`; each file starts with a
  short "why" comment.
- Tests sit next to the code as `*.test.js`. Fixtures in `__fixtures__/` beside them.
- Constants: none for behaviour. Anything tunable is a config key (05). Only true constants
  (store names, event type strings, message types) live in code, in one file each.
- Client React files start with `"use client"`. Hooks use default exports, as in the repo.
- Errors: typed errors (`SleepError` with `code`) from `core/errors.js`; never swallow, always
  publish `log/error` or `store/error`.
- Next 16 has breaking changes (see `AGENTS.md`): read the bundled docs in
  `node_modules/next/dist/docs/` before writing routes, manifest or service-worker code.

## Folder tree

```
src/sleep/
  core/
    bus.js                 publish/subscribe
    events.js              event type constants
    clock.js               real clock + createFakeClock for tests
    errors.js              SleepError and codes
    ids.js                 time-sortable ids (ses_, evt_, gap_, clp_, epi_)
    log.js                 capped diagnostics ring
    config/
      defaults.js          every default value (05 table)
      schema.js            types and ranges for validation
      index.js             makeConfig(overrides) → frozen config + version + hash
      hash.js              stable hash of config content
  platform/
    index.js               picks adapters once
    capabilities.js        feature detection
    captureSource.web.js   getUserMedia wrapper with track/device events
    keepAwake.web.js       Screen Wake Lock + re-acquire
    keepAwake.video.js     optional hidden-video fallback (flag)
    power.web.js           Battery Status API or null
    persistence.web.js     storage.persist/estimate
    singleInstance.js      Web Locks + BroadcastChannel fallback
  capture/
    graph.js               build/teardown AudioContext + worklet node
    messages.js            worklet message parsing, seq gap detection
    ringBuffer.js          fixed TypedArray ring
    bufferPool.js          reusable transferable buffers
    levelMeter.js          per-block dBFS, throttled bus updates
  worker/
    protocol.js            message types and shapes
    client.js              classify() with timeout, latest-wins, restart
    inference.worker.js    ORT session, log-mel, logits + embedding
  detect/
    noiseFloor.js          rolling percentile via histograms
    histogram.js           fixed-bin histogram helpers
    snrGate.js             decides which windows to classify
    scores.js              softmax/energy/unknown from logits
    labelMap.js            ESC-50 → bedroom classes
    smoother.js            per-class median filter
    hysteresis.js          on/off thresholds per class
    eventBuilder.js        open/merge/close/split events
    episodes.js            snore episodes and periodicity
    bands.js               loudness band from SNR
    feedback.js            prototype suppression (phase 5)
    pipeline.js            wires the stages for one window
  clips/
    policy.js              keep/skip/replace decisions
    clipRecorder.js        pre-roll capture from the clip ring
    wav.js                 PCM → WAV bytes
  session/
    transitions.js         pure state table: next(state, event)
    effects.js             effect runners (open capture, acquire lock, …)
    supervisor.js          runs the machine, owns resources
    watchdog.js            frames, flat signal, clock jump checks
    gaps.js                open/merge/close gap records
    heartbeat.js           periodic lastHeartbeatAt writes
    launchRecovery.js      close or resume orphaned sessions
    checks.js              pre-night checklist producing warnings
  store/
    recordStore.idb.js     IndexedDB RecordStore
    clipStore.opfs.js      OPFS ClipStore
    clipStore.idb.js       IndexedDB blob ClipStore
    schema.js              store names and indexes
    migrations.js          versioned migrations
    batcher.js             queued, batched writes
    quota.js               estimate + thresholds
    retention.js           clip expiry and cleanup
    exportImport.js        JSON export/import
    zip.js                 store-only zip writer (phase 4)
    repos/
      sessions.js  events.js  episodes.js  gaps.js  minutes.js
      clips.js  labels.js  tags.js  settings.js  logs.js
  analytics/
    minuteAggregator.js    live per-minute records
    covered.js             covered time and gap merge
    nightSummary.js        summary fields (08)
    merge.js               merge sessions sharing nightOf
    trends.js              rolling medians and IQR
    heatmap.js             hour-of-night matrix
    tagEffects.js          arms, gating, effect
    bootstrap.js           seeded bootstrap CI
    stats.js               median, quantiles, seeded RNG
    text.js                summary sentence templates
  index.js                 createSleepEngine(platformDeps) for the UI

public/worklets/sleep-capture.js   built from scripts/build-worklet.mjs (inlines resampler)
public/sw.js (or Next-generated)   precache shell, model, wasm; update gating
src/app/sleep/                     page.js, night/[id]/page.js, trends/page.js,
                                   settings/page.js, onboarding/page.js, layout.js
src/app/manifest.js                PWA manifest
src/hooks/sleep/                   useSleepEngine.js, useSessionState.js, useNightReport.js,
                                   useTrends.js, useClips.js, useSettings.js
src/components/sleep/              components listed in 07
```

## Dependency rules (who may import whom)

```
core      ← everything
platform  ← session, index (only)
capture   ← session
worker    ← session (client), worker file imports src/ml/*
detect    ← session/pipeline wiring, analytics (types only)
clips     ← session
store     ← session, analytics, hooks (through index.js only)
analytics ← hooks (through index.js), session (minuteAggregator)
session   ← index.js
index.js  ← hooks
hooks     ← components
```

- `detect/`, `analytics/`, `core/` never import browser APIs. They must run in Node tests.
- Only `platform/`, `store/*.idb.js`, `store/clipStore.opfs.js`, `capture/graph.js` and the
  worker touch browser globals.
- Components never import from `src/sleep/` directly: only from `src/hooks/sleep/`.
- A lint rule (`no-restricted-imports`) enforces the boundaries. The repo has no ESLint config
  today, so M1 adds a flat `eslint.config.mjs` scoped to the sleep folders.

## Engine facade (`src/sleep/index.js`)

```js
/** @returns {{ supervisor, bus, reports: { night(id), trends(range) },
 *   clips: { list(sessionId), play(id), star(id), remove(id) },
 *   labels: { set(eventId, verdict, relabel?) }, tags, settings,
 *   data: { exportJson(), exportZip(), importFile(file), deleteNight(id), deleteAll() },
 *   dispose() }} */
createSleepEngine({ platform, config, clock })
```

Hooks create one engine per app (a module-level singleton inside `useSleepEngine`, disposed on
`pagehide` only when no session is active).
