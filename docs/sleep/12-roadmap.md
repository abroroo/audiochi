# 12 · Roadmap

Each task is sized for one PR (≈ 1 day or less), lists the docs it depends on, and ships with
its tests. A phase ends only when its exit criteria are met.

## M0 · Spike: will a phone survive the night? (before any real UI)

Goal: measure overnight survival and battery on Adam's own phone with the cheapest possible page.

| # | Task | Docs |
|---|---|---|
| 0.1 | `/sleep/spike` page: getUserMedia (AGC/NS/EC off), one AudioContext, a minimal worklet posting RMS, wake lock, a black screen with elapsed time | 02 |
| 0.2 | Log every 30 s to IndexedDB: RMS, `ctx.state`, track `muted`/`readyState`, `visibilityState`, wake-lock held, battery level/charging when available | 02, 04 |
| 0.3 | Log every lifecycle event with a timestamp (track, context, visibility, pagehide, devicechange, wake-lock release) | 04 |
| 0.4 | Morning page: coverage timeline of the log, gaps, battery curve; JSON export | 08 |
| 0.5 | Optional flags to compare: `platform.silentAudioHack`, `platform.videoKeepAwake` | 02 |

Exit criteria:
- Two full nights on Adam's phone, installed PWA, charging: coverage ≥ 95 % and battery not
  dropping while charging.
- One night with deliberate interruptions (call, alarm, app switch, lock 1 min): each one shows
  up as a logged gap and recovery works.
- Decision recorded in 13: stay web, or move Capacitor earlier.

## M1 · Engine core (no UI beyond a debug page)

| # | Task | Docs |
|---|---|---|
| 1.1 | `core/`: bus, events, clock (+fake), errors, ids, log | 03, 10 |
| 1.2 | `core/config/`: defaults (all of 05), schema validation, makeConfig, hash | 03, 05 |
| 1.3 | `capture/ringBuffer`, `bufferPool`, `levelMeter` | 05 |
| 1.4 | `scripts/build-worklet.mjs` + `public/worklets/sleep-capture.js` (mono, resample, blocks, seq); equality test vs `src/ml/resample.js` | 05 |
| 1.5 | `capture/graph.js` + `messages.js` (build/teardown, sample-rate reread, seq gaps) | 05 |
| 1.6 | `worker/`: protocol, inference worker (ORT from our origin, log-mel inside), client with timeout + latest-wins + restart | 03 |
| 1.7 | `detect/`: histogram, noiseFloor, snrGate, scores, labelMap, smoother | 05 |
| 1.8 | `detect/`: hysteresis, eventBuilder (+ property tests), bands, episodes | 05, 11 |
| 1.9 | `detect/pipeline.js` + `analytics/minuteAggregator.js` | 05, 08 |
| 1.10 | `session/transitions.js` (full table of 04, pure) + tests for every row | 04 |
| 1.11 | `session/`: effects, supervisor, watchdog, gaps, heartbeat | 04 |
| 1.12 | `platform/` web adapters + capabilities + singleInstance | 02, 03 |
| 1.13 | Simulated-night harness and scenarios 1–6 | 11 |

Exit: all simulated scenarios 1–6 pass; debug page records a real night with events in memory.

## M2 · Storage

| # | Task | Docs |
|---|---|---|
| 2.1 | `store/schema.js`, `migrations.js` (v1), `recordStore.idb.js` + contract tests | 06 |
| 2.2 | `store/batcher.js` + repos (sessions, events, episodes, gaps, minutes, logs) | 06 |
| 2.3 | `clipStore.opfs.js`, `clipStore.idb.js` + contract tests; probe and fallback | 06 |
| 2.4 | `clips/`: wav, policy (+ tests for quotas and replacement), clipRecorder | 05 |
| 2.5 | `quota.js`, `persistence.web.js`, `retention.js` | 06 |
| 2.6 | `session/launchRecovery.js` + scenario 7, storage-full scenario 8 | 04, 11 |
| 2.7 | `exportImport.js` (JSON) | 06 |
| 2.8 | Service worker: precache shell, model, metadata, space, ORT wasm; update gating during sessions | 02 |

Exit: a real night on the phone survives a forced reload (resume works), data persists, export
re-imports into a clean profile with identical summaries.

Status (M2 code): tasks 2.1–2.8 built with tests; scenarios 7 and 8 and the export round-trip
pass in simulation. The device part of the exit (a real night with a forced reload) is still to
run on the phones, from `/sleep/debug` (launch shows the "Continue last night" offer).

## M3 · Night flow and report (first usable version)

| # | Task | Docs |
|---|---|---|
| 3.1 | `src/sleep/index.js` facade; hooks `useSleepEngine`, `useSessionState` | 10 |
| 3.2 | `/sleep` home: idle, checking, ready+warnings, failed, resumeOffer, otherTab | 07 |
| 3.3 | Night screen: all states, long-press stop, burn-in shift, reduced motion | 07 |
| 3.4 | Onboarding flow (install, consent, permission, placement, unsupported) | 07 |
| 3.5 | `analytics/`: covered, nightSummary, merge, text | 08 |
| 3.6 | Report page: summary tiles, timeline, hourly bars, quality box, empty/partial/short/error | 07, 08 |
| 3.7 | Clip list + player + label buttons (labels stored; no suppression yet) | 07 |
| 3.8 | Tags on a night (chips) and notes | 07 |
| 3.9 | Settings: retention, keep talk, storage view, export, delete night/all, disclaimer | 07 |
| 3.10 | Manifest + install prompt + icons | 02 |

Exit: Adam uses it for 7 nights; every night has a report; no unexplained gaps; at least 10
clips reviewed and the precision of snore events (Me + Partner vs Not this sound) is written down.

**Added after review:** the report's clip rows carry label buttons from M3 on: Me / Partner /
Not this / Something else… (name it). Labels are only stored in M3; the app learns from them
in M5 (`detect/feedback.js`).

Status (M3 code): tasks 3.1–3.10 built with tests (view models, services, components with
Testing Library, boundaries), checked in headless Chrome with a fake microphone at 390×844 and
360×740. Exit (7 real nights, 10+ clips reviewed) is still to run on the phones.

## M4 · Trends

| # | Task | Docs |
|---|---|---|
| 4.1 | `analytics/stats.js`, `trends.js` (rolling median, IQR, quality filter) | 08 |
| 4.2 | `heatmap.js` + Heatmap component | 08 |
| 4.3 | `bootstrap.js`, `tagEffects.js` + TagEffects component with gating | 08 |
| 4.4 | Trends page with all states (tooLittleData, tagGated, lowQuality) | 07 |
| 4.5 | ZIP export (`zip.js`) with clips | 06 |
| 4.6 | "usual" (7-night median) on the report tiles | 08 |
| 4.7 | Tags manager in Settings: add, rename, archive, restore | 07 |
| 4.8 | 45-night fixture with tags (`__fixtures__/nights.js`), every trends state reachable | 11 |

Exit: 3 weeks of data show trends; tag effects gated correctly; numbers reproduce from export.

Status (M4 code): tasks 4.1–4.8 built with tests (analytics, services, view models, ZIP
round trip with clips, components, hooks). The trends numbers, tag effects and heatmap
reproduce exactly from a JSON export imported into a clean profile (`services/trends.test.js`).
Checked in headless Chrome at 390×844 and 360×740 with the 45-night fixture imported:
tooLittleData, ready (7/30/90 days, month), lowQuality (toggle), tagGated, every metric,
tags manager, report tiles with "usual", ZIP export and re-import. Not built: the 08 week
view (median per weekday). Exit (3 weeks of real nights) is still to run on the phones.

## M5 · Personalization and polish

| # | Task | Docs |
|---|---|---|
| 5.1 | Event `embedding64` capture (project in worker), stored on events | 05 |
| 5.2 | `detect/feedback.js` prototypes and suppression; config version bump | 05 |
| 5.3 | Report: suppressed events hidden with a toggle; confirmed % | 08 |
| 5.4 | Optional loudness calibration (approx. dB offset per device) | 01 |
| 5.5 | Teach a custom sound (reuse few-shot) mapped to a bedroom class | 01 |
| 5.6 | Accessibility pass (screen reader, contrast toggle, table views) | 07 |
| 5.7 | Device soak round on 4 devices; fix findings | 11 |

## M6 · Later (only if needed)

- Capacitor build with native capture + keep-awake adapters (02).
- Retrained bedroom model: VocalSound (CC BY-SA 4.0) and AudioSet snoring/breathing/cough
  segments, with room impulse responses and fan noise mixed at 0–20 dB SNR; a reduced class
  head. Verify every dataset licence first. ESC-50 is CC BY-NC: fine for this non-commercial
  project, not for a paid app.
- Voice enrollment for sleep talk: read aloud for ~30 s, store a voice embedding from a small
  speaker-recognition model (ECAPA/x-vector class, ~5–20 MB ONNX, own worker), and mark
  talk events as "you" or "someone else". Not for snoring: snores recorded awake don't match
  real ones; snore attribution comes from the Me / Partner labels instead.
- Cloud backup behind the storage adapter (e.g. Supabase), opt-in, encrypted.
