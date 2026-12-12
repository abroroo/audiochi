# 05 · Audio capture and detection

## Capture graph

```
captureSource.open()  (AGC, noise suppression, echo cancellation all off)
   │ MediaStream
   ▼
AudioContext (one per session, created in arming, closed in stopping)
   │ MediaStreamAudioSourceNode
   ▼
AudioWorkletNode "sleep-capture"  (public/worklets/sleep-capture.js)
   ├─ downmix to mono
   ├─ resample device rate → capture.modelRate (16 kHz), streaming, stateful
   ├─ every capture.blockMs (100 ms): post { pcm: Float32Array(1600), rms, peak, seq, t }
   │    (buffer from a pool the main thread returns; transferable)
   └─ no output connected to speakers (node output → nothing; a zero-gain sink if a
      browser needs the node pulled)
```

- The sample rate is read from `ctx.sampleRate` **after every (re)build** and passed to the
  worklet in `processorOptions`. It is stored on the session as `deviceRate` and in the log on
  change (Bluetooth route changes can alter it).
- The resampler is a copy of `src/ml/resample.js` inlined into the worklet file by a tiny build
  step (`scripts/build-worklet.mjs`, template `scripts/sleep-capture.template.js`), because
  worklet module imports are not reliable on all browsers. A unit test checks both copies give
  identical output and that the built file is up to date. `npm run sleep:assets` (run by
  `predev`/`prebuild`) rebuilds it and copies the ORT wasm into `public/ort/` (gitignored).
- `seq` numbers let the main thread detect dropped blocks (`stats.blocksDropped`).

## Ring buffers (`capture/ringBuffer.js`)

| Ring | Contents | Size (default) | Used by |
|---|---|---|---|
| `modelRing` | 16 kHz float PCM | `detect.windowSec` + 1 s = 3 s (48k floats, 192 KB) | window extraction |
| `clipRing` | 16 kHz Int16 PCM | `clips.preRollSec` + `clips.maxSec` + 2 s = 14 s (448 KB) | clip recorder |

Both are fixed `TypedArray`s with a write index: no allocation per block. `read(into, n)` copies
into a caller-owned buffer from the window pool.

## Window cadence

- Every `detect.hopSec` (default 1 s) of **audio time** (counted in samples, not timers), the
  pipeline takes the last `detect.windowSec` (2 s) from `modelRing`.
- Driving the cadence from sample counts means a throttled timer cannot skew it: if the page
  stalls, blocks arrive late but in order, and windows are still 1 s apart in audio time.
- 8 h ≈ 28,800 windows; the SNR gate skips most quiet ones.

## Pipeline stages

Each stage is one pure module under `src/sleep/detect/` with signature
`createX(config) → { push(input) → output, reset() }`. `detect/pipeline.js` wires them.

### 1. Level and noise floor (`detect/noiseFloor.js`)

- Input: per-block RMS (dBFS) from the worklet.
- Floor = rolling percentile `detect.floor.percentile` (20th) of block levels over the last
  `detect.floor.windowMin` (10 min), using a fixed histogram (bins of `detect.floor.binDb`
  = 0.5 dB from −140 to 0 dBFS) with a ring of per-minute histograms. O(1) memory, no sorting.
- Until `detect.floor.warmupSec` (60 s) of audio exists, use the running percentile so far.
- Output per block: `{ floorDb, levelDb }`. The floor is also written per minute.

### 2. SNR gate (`detect/snrGate.js`)

- Window level = `detect.gate.levelStat` of block levels in the window (default `"p90"`, i.e.
  near the loud part, so a short snore inside a quiet window still counts).
- `snrDb = windowLevel − floorDb`.
- Classify if `snrDb ≥ detect.gate.snrDb` (6) **and** `windowLevel ≥ detect.gate.minDbfs` (−85).
- Also classify one quiet window every `detect.gate.sampleQuietEvery` (30) windows, so
  `unknownPct` and the "nothing happened" story are based on data, not assumption.
- Replaces the fixed `QUIET_DB = −55` in `useLiveClassifier`, which would drop soft snoring.

### 3. Classifier (worker)

- Worker returns `logits` (50) and `embedding` (256) for the window; `ms` for timing stats.
- Main thread computes `probs = softmax(logits, meta.temperature)` and
  `energy = energyScore(logits)`; `unknown = energy > meta.unknownEnergyThreshold`.
- The embedding is projected to 64-d with `space.project` only when needed (event summary,
  feedback), not every window.

### 4. Label map (`detect/labelMap.js`)

Config `labels.map` collapses ESC-50 classes into bedroom classes; each bedroom score is the sum
of mapped probabilities.

| Bedroom class | ESC-50 labels (default map) |
|---|---|
| `snore` | snoring |
| `cough` | coughing |
| `breathing` | breathing |
| `alarm` | clock alarm |
| `talk` | (from the speech prototype check, `space.soundsLikeSpeech`) |
| `other` | everything else, and any window where `unknown` is true and no bedroom class has p ≥ `labels.unknownOverrideP` (0.8) |

The map is data, so adding "sneeze" or "dog" later is a config change plus a version bump.

As built (M1): when the speech check fires (`labels.talkFromSpeech`), the unmapped mass ("other")
moves to `talk`; an unknown window without a confident bedroom class scores `other = 1`. The
speech check needs the projected embedding, so it runs for every *classified* window (not
every window: gated quiet windows are never projected).

### 5. Smoothing (`detect/smoother.js`)

Per class, the median of the last `detect.smooth.size` (3) window scores. Quiet (gated) windows
count as score 0, so events end when the sound stops. The median is centred: its output
describes the middle window, so detection runs `(size − 1) / 2` windows behind the newest one
and onsets are not shifted late. Skipped windows (model busy or down) repeat the last scores.

### 6. Hysteresis (`detect/hysteresis.js`)

Per class: active when smoothed score ≥ `events.<class>.onP`, inactive when < `events.<class>.offP`.
Only one class can open at a time per window: the highest active score wins; ties broken by
`labels.priority` (`alarm > talk > cough > snore > breathing > other`).

### 7. Event builder (`detect/eventBuilder.js`)

- Open on hysteresis activation; the onset is moved back to the window start.
- Close when inactive for longer than `events.<class>.mergeGapSec`; end = last active window end.
- Drop events shorter than `events.<class>.minSec`.
- Split events longer than `events.maxSec` (600) so no record spans hours.
- Each closed event carries: `start, end, cls, peakP, meanP, peakSnrDb, peakDbfs, band,
  unknownShare, windows, embedding64` (mean of projected window embeddings, phase 5).
- Loudness band from `peakSnrDb` with `events.bandsSnrDb` = [10, 20, 30] →
  `quiet | light | loud | veryLoud`.

### 8. Episodes (`detect/episodes.js`, `detect/onsets.js`)

- **Changed in M1.** A 2-s window with a 1-s hop cannot separate snores 3 s apart: the windows
  overlap, the median filter fills single quiet windows, and a whole snore train becomes one
  long event (split only by `events.maxSec`). Episode grouping and periodicity therefore use
  **breath onsets**, not event onsets: `onsets.js` marks a 100 ms block whose level rises
  `detect.onset.riseDb` (6) over the floor after having fallen below `fallDb` (3), at most one
  per `minIntervalSec` (1). Onsets heard while a snore event is active are snore onsets.
- An episode opens when at least `episodes.minEvents` (3) snore onsets fall within
  `episodes.windowSec` (60). Episodes are fed live (window by window), so an episode inside one
  long event opens within seconds, not when the event closes.
- Periodicity: median inter-onset interval (gaps longer than `windowSec` ignored) between
  `episodes.periodMinSec` (2) and `episodes.periodMaxSec` (8) → `regular: true`.
  Breathing-rate spacing is the best single filter against fans and one-off noises.
- An episode closes after `episodes.closeAfterSec` (120) without snoring (an active snore
  window counts as snoring).
- A snore event gets `episodeId` when it closes while the episode is open. Events that came
  before the episode opened (the first 1–2 separate snores) keep `episodeId: null`; analytics
  should use time overlap with episodes, not only the id.
- With `metrics.snoreRequiresEpisode` (true), snore seconds outside any episode are kept as
  events but excluded from `snoreMinutesPerHour`.

### 9. Feedback loop (`detect/feedback.js`, phase 5)

- Labels per event, one tap on a clip in the report: `me`, `partner`, `notThis`, or
  `other: <name>` ("Something else…", e.g. "fan", "cat"; becomes a named sound the app learns
  to recognise and keep out of your stats). Optionally `relabel: <class>`.
- Labels are collected from the first usable version (M3), so the learning in M5 has data on
  day one. Each label is stored with the event's `embedding64`.
- Prototypes per bedroom class from labelled `embedding64`s using `fewshot.prototypeOf`:
  positive (`me`) and negative (`partner`, `notThis`).
- At runtime, for an event candidate of class C: if
  `sim(neg_C) > sim(pos_C) + feedback.marginSim` (0.05) and `sim(neg_C) ≥ feedback.minSim`
  (0.6), mark the event `suppressed` (kept, hidden by default, counted separately).
- Needs `feedback.minLabels` (5) labels per side before it acts.

## Clips (`clips/clipRecorder.js`, `clips/policy.js`, `clips/wav.js`)

- On `event/opened`, the recorder marks the start at `onset − clips.preRollSec` (2 s) in
  `clipRing`. On `event/closed`, it copies until `end + clips.postRollSec` (1 s), capped at
  `clips.maxSec` (10 s).
- `policy.js` decides keep or skip before any bytes are written:
  - per-class quota `clips.quota.<class>` (snore 12, cough 6, other 6, alarm 2, breathing 2,
    talk 4; talk was 0, see D20);
  - `clips.keepTalk` (false) forces the talk quota to 0 and keeps talk out of review slots too;
  - nightly cap `clips.maxPerNight` (30);
  - score = `meanP × (1 + peakSnrDb / 30)`; when a quota is full, a better clip replaces the
    worst one (the old file is deleted);
  - always reserve `clips.reviewSlots` (4) for low-confidence or high-unknown events, the most
    useful ones to label;
  - the first event of each episode gets a score bonus `clips.episodeBonus` (0.2).
  - As built (M2): an event is review-eligible when `meanP < clips.reviewMaxP` (0.7) or
    `unknownShare ≥ clips.reviewMinUnknown` (0.5); review slots rank by
    `1 − meanP + unknownShare` and are tried first, then the class pool. Class clips share
    `maxPerNight − reviewSlots`; when that cap is hit a better clip replaces the worst class
    clip. Slots are reserved at decision time (writes are async) and given back if the write
    fails.
  - As built (M2): the clip ring lives in `clips/clipCapture.js` (Int16, `preRollSec + maxSec +
    clips.ringSlackSec` seconds), fed from the same 100 ms blocks as the pipeline. A clip is
    copied out as soon as its samples exist (so a long event still gets its first `maxSec`),
    and pre-roll never reaches back across a gap in block times. A clip still waiting for
    post-roll is cut short when audio stops or the next event opens.
- Encoding: 16 kHz mono 16-bit WAV (`wav.js`), 32 KB/s → ≤ 320 KB per clip, ≤ ~10 MB per night.
  `clips.format` (`"wav"`) leaves room for a later AAC/Opus re-encode.

## Minute aggregation (`analytics/minuteAggregator.js`)

Runs live during the night (cheap) and emits `minute/closed` each wall-clock minute:
`floorDb, leqDb, l10Db, maxDb, coveredSec, windows, windowsClassified, windowsUnknown,
windowsSkipped, secondsByClass {snore, cough, talk, breathing, alarm, other},
eventsByClass, snoreBandSec {quiet, light, loud, veryLoud}, spectrum` (D38).
Leq is the energy mean of block levels; L10 from a per-minute histogram. `coveredSec` counts
blocks that arrived, so gap time is excluded by construction. `secondsByClass` and
`snoreBandSec` add `detect.hopSec` per window whose hysteresis winner is that class (window
level, not event extents), and `eventsByClass` counts event onsets. The aggregator is created
by the session and injected into the pipeline.

`spectrum` (config 1.3.0): every `landscape.everyBlocks` (10) blocks, i.e. once a second, the
last `landscape.nFft` (512) samples of a block go through `detect/spectrum.js` (Hann, FFT, the
model front end's Slaney mel filters with `landscape.bands` = 32 bands over 50–7600 Hz, dB).
The minute keeps the mean dB per band, quantised to bytes (`analytics/spectrum.js`). It is
computed on the main thread from capture blocks, not from the worker's log-mel, because the
worker only sees windows above the SNR gate and quiet minutes need a spectrum too; cost is
one 512-point FFT per second. `landscape.bands: 0` turns it off.

## Parameter table (defaults, all in `core/config/defaults.js`)

| Key | Default | Unit | Notes |
|---|---|---|---|
| `capture.modelRate` | 16000 | Hz | must match model metadata |
| `capture.blockMs` | 100 | ms | worklet post size |
| `capture.constraints` | AGC/NS/EC off | — | per platform adapter |
| `detect.windowSec` | 2 | s | from model metadata |
| `detect.hopSec` | 1 | s | |
| `detect.floor.percentile` | 20 | % | |
| `detect.floor.windowMin` | 10 | min | |
| `detect.floor.binDb` | 0.5 | dB | |
| `detect.floor.warmupSec` | 60 | s | |
| `detect.gate.snrDb` | 6 | dB | |
| `detect.gate.minDbfs` | −85 | dBFS | |
| `detect.gate.levelStat` | `"p90"` | — | `p90`, `max`, `mean` |
| `detect.gate.sampleQuietEvery` | 30 | windows | |
| `detect.smooth.size` | 3 | windows | odd |
| `labels.map` | table above | — | versioned |
| `labels.unknownOverrideP` | 0.8 | — | |
| `labels.priority` | alarm, talk, cough, snore, breathing, other | — | |
| `events.snore.onP` / `offP` | 0.6 / 0.4 | — | |
| `events.snore.minSec` / `mergeGapSec` | 1 / 1.5 | s | small gap keeps snores separate for periodicity |
| `events.cough.onP` / `offP` | 0.6 / 0.4 | — | |
| `events.cough.minSec` / `mergeGapSec` | 0.5 / 2 | s | window hop limits real resolution to ~1 s |
| `events.talk.minSec` / `mergeGapSec` | 1 / 2 | s | |
| `events.alarm.minSec` / `mergeGapSec` | 2 / 3 | s | |
| `events.breathing.minSec` / `mergeGapSec` | 2 / 2 | s | |
| `events.other.minSec` / `mergeGapSec` | 1 / 2 | s | |
| `events.maxSec` | 600 | s | split longer |
| `events.bandsSnrDb` | [10, 20, 30] | dB | band edges |
| `episodes.minEvents` | 3 | count | |
| `episodes.windowSec` | 60 | s | |
| `episodes.periodMinSec` / `periodMaxSec` | 2 / 8 | s | |
| `episodes.closeAfterSec` | 120 | s | |
| `metrics.snoreRequiresEpisode` | true | — | |
| `feedback.minLabels` | 5 | count | per side |
| `feedback.marginSim` / `minSim` | 0.05 / 0.6 | cosine | |
| `clips.preRollSec` / `postRollSec` / `maxSec` | 2 / 1 / 10 | s | |
| `clips.maxPerNight` | 30 | count | |
| `clips.quota.*` | snore 12, cough 6, other 6, alarm 2, breathing 2, talk 0 | count | |
| `clips.reviewSlots` | 4 | count | |
| `clips.episodeBonus` | 0.2 | score | |
| `clips.keepTalk` | true (was false, D26) | — | user setting (`prefs.keepTalk` overrides) |
| `clips.format` | `"wav"` | — | |
| `retention.clipDays` | 30 | days | user setting; starred kept |
| `worker.timeoutMs` | 4000 | ms | |
| `worker.restartBackoffMs` | [1000, 5000, 30000] | ms | |
| `watchdog.noFramesSec` / `flatSec` / `clockJumpSec` | 5 / 20 / 60 | s | |
| `recovery.backoffMs` / `maxBackoffMs` / `maxAttempts` | 1000 / 60000 / 20 | — | exponential |
| `wake.retrySec` | 60 | s | |
| `session.heartbeatSec` | 30 | s | |
| `session.resumeWindowMin` | 90 | min | |
| `session.morningHour` | 6 | h | local time |
| `session.maxHours` | 14 | h | auto stop |
| `session.minMinutes` | 15 | min | shorter sessions marked `short` |
| `power.stopBelowPct` | 5 | % | when not charging |
| `store.batchMs` / `batchMax` | 10000 / 200 | ms / records | |
| `store.maxConsecutiveErrors` | 5 | count | |
| `session.nightCutHour` | 12 | h | starts before this local hour belong to the previous night |
| `retention.maxClipMb` | 300 | MB | global clip cap |
| `retention.recordDays` | null | days | null = keep records forever |
| `store.minFreeMb` / `noClipsBelowMb` | 200 / 50 | MB | checks warn / clips off |
| `report.lowCoveragePct` | 80 | % | `partial` report and `fair` quality threshold |
| `report.floorShiftDb` | 15 | dB | floor change vs usual that triggers a placement note |
| `analytics.napStartHour` / `napEndHour` | 10 / 18 | h | sessions starting in this window are naps |
| `trends.minNights` | 3 | nights | before trends show |
| `trends.minNightsPerArm` | 5 | nights | tag-effect gating |
| `trends.rangeDays` | 30 | days | 14, 30 or 90 |
| `trends.rollingNights` | 7 | nights | rolling median |
| `trends.heatmapStartHour` / `heatmapEndHour` | 21 / 9 | h | local time |
| `trends.bootstrapIters` | 2000 | count | seeded |
| `platform.silentAudioHack` | false | — | experiment flag, M0 only |
| `platform.videoKeepAwake` | false | — | old-iOS fallback flag |
| `ui.levelHz` | 4 | Hz | level meter updates |
| `ui.shiftMin` | 5 | min | night-screen burn-in shift |
| `ui.shiftPx` | 6 | px | burn-in shift size (eight positions) (M3) |
| `ui.stopHoldMs` | 1500 | ms | hold time for Stop (M3) |
| `ui.slowArmMs` | 3000 | ms | arming longer than this says "loading the sound model" (M3) |

Keys added while building M1 (same file, `core/config/defaults.js`):

| Key | Default | Unit | Notes |
|---|---|---|---|
| `model.metadataUrl` / `dir` / `spaceUrl` | `/models/…` | — | model files |
| `capture.workletUrl` | `/worklets/sleep-capture.js` | — | built worklet |
| `capture.poolSize` | 8 | buffers | window buffer pool |
| `capture.reanchorMs` | 2000 | ms | re-anchor block times to the wall clock past this drift |
| `detect.floor.minDb` / `maxDb` | −140 / 0 | dBFS | histogram range; also the level-meter floor |
| `detect.onset.riseDb` / `fallDb` | 6 / 3 | dB | breath onsets over the floor |
| `detect.onset.minIntervalSec` / `logCapacity` | 1 / 1024 | s / count | |
| `labels.classes` | snore, cough, talk, breathing, alarm, other | — | bedroom classes |
| `labels.talkFromSpeech` | true | — | speech check feeds `talk` |
| `events.<class>.onP` / `offP` | 0.6 / 0.4 | — | for every class, not only snore and cough |
| `worker.loadTimeoutMs` | 30000 | ms | model load |
| `worker.ortWasmPaths` | `/ort/` | — | ORT wasm from our origin (`scripts/copy-ort-wasm.mjs`) |
| `watchdog.flatDbfs` / `checkMs` | −140 / 1000 | dBFS / ms | |
| `session.lockName` | `audiochi-sleep-session` | — | Web Lock name |
| `log.capacity` | 2000 | entries | diagnostics ring |

Keys added while building M2 (config version 1.1.0):

| Key | Default | Unit | Notes |
|---|---|---|---|
| `clips.quota.talk` | 4 (was 0) | count | used only when `clips.keepTalk` is on (D20) |
| `clips.reviewMaxP` / `reviewMinUnknown` | 0.7 / 0.5 | — | review-slot eligibility |
| `clips.ringSlackSec` | 2 | s | clip ring = preRoll + maxSec + slack |
| `store.maxQueue` | 5000 | records | cap on records re-queued after failed batches |
| `store.logCapacity` / `logLevel` | 2000 / `"info"` | entries / level | persisted log per session |
| `store.exportPageSize` | 500 | records | export/import page size |
| `sw.url` / `sw.scope` | `/sleep-sw.js` / `/sleep` | — | service worker (D22) |
