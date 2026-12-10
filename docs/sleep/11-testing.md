# 11 · Testing

## Layers

| Layer | Tool | What |
|---|---|---|
| Unit | Jest (existing setup) | Every pure module: detect stages, analytics, config, transitions, gaps, policy, wav, ring buffer, histogram |
| Contract | Jest | Each adapter implementation passes the same interface test suite (`recordStore.contract.js` run against fake-indexeddb and an in-memory store; `clipStore.contract.js` against OPFS mock and IDB) |
| Simulated night | Jest + fake clock | Whole engine without a browser: fake capture source pushing PCM from fixtures, fake worker returning scripted logits, fake clock fast-forwarding 8 h in seconds |
| Property | `fast-check` | Event builder and gap merge invariants |
| Migration | Jest + fake-indexeddb | Open fixture DBs of every past version; migrate; verify records |
| Component | React Testing Library | Every UI state in 07 renders from a mocked hook state |
| E2E | Cypress (existing) | Onboarding, start/stop with a fake mic file (`--use-file-for-fake-audio-capture`), report renders |
| Device soak | Manual checklist | Real phones overnight |

New dev dependencies: `fake-indexeddb`, `fast-check`.

## Simulated night (`src/sleep/__sim__/`)

- `fakeCaptureSource` streams 100 ms blocks built from a **script**: silence with a noise floor,
  snore trains with a given period, coughs, talk, a fan turning on, and timed faults.
- `fakeWorker` maps each window to logits from the script (so detection is tested
  independently of the model) or runs the real ONNX model in Node for an integration variant.
- `fakeClock` advances audio time and wall time; can jump wall time to simulate freezes and DST.
- Scenarios (each one test):
  1. Quiet night → empty report, coverage 100 %.
  2. Snore train 3 s period for 20 min → one episode, regular, correct minutes.
  3. Irregular loud bangs → no episode, `other` events, snore metrics 0.
  4. Phone call at 02:00 for 3 min → gap `muted`, recovery, metrics exclude gap.
  5. Track ended + recovery fails 5 times + `VISIBLE` → recovers, one merged gap.
  6. Worker crash → gap `model`, restart.
  7. Kill at 03:12 (stop pumping, persist nothing more) → relaunch → resume offer → merged night.
  8. Storage full at 04:00 → clips off, records continue.
  9. DST jump → hourly rows correct.
  10. Fan on at 01:00 → floor rises, no false snore episode.

## Property tests

- Event builder: events never overlap within a class; each event ≥ `minSec`; total event time ≤
  active window time; feeding the same windows in one call or in pieces gives the same events.
- Gap merge: merged gaps are disjoint and sorted; covered time + gap time = session time.

As built (M2): contract suites are `store/recordStore.contract.js` (memory store and
fake-indexeddb) and `store/clipStore.contract.js` (fake OPFS in `store/__fixtures__/`,
IndexedDB blobs, memory blobs). Scenarios 7 and 8 are in `__sim__/storage.test.js`; the
export round-trip (`store/exportImport.test.js`) records a simulated night, imports it into a
clean fake-indexeddb profile and compares per-night summaries. Scenarios 9 (DST hourly rows,
needs M3 analytics) and 10 (fan, detection only) are not part of M2.
- Hysteresis: no event opens below `onP`; none stays open past `offP` + merge gap.

## Performance tests (Node, run in CI with loose bounds)

- Pipeline per window (without model) < 1 ms; no allocation per window (check with
  `--expose-gc` heap delta over 30k windows).
- Minute aggregator and noise floor over 8 h of blocks under 2 s total.
- Trends over 365 nights under 200 ms.

## Device soak checklist (`docs/sleep/soak-log.md` filled per run)

Devices: iPhone on iOS 18.x, iPhone on iOS 26.x, a Samsung Android (aggressive power
management), a Pixel. Each in Safari tab / Chrome tab **and** installed PWA.

For each run record:
- Device, OS, browser, installed or tab, app version, config version.
- Start battery %, end battery %, charging yes/no, brightness setting, Auto-Lock setting.
- Session duration, coverage %, number and causes of gaps, longest gap.
- Wake lock held all night? Screen locked at any point?
- Max device temperature feel (cool / warm / hot) and any throttling warnings.
- Interruptions tested on purpose: phone call, alarm, Bluetooth connect, app switch 1 min,
  screen lock 1 min, unplug charger.
- Clips saved, storage used, report correct against listening to clips (spot check 10 events:
  true/false positive).
- Anything surprising, with diagnostics log export attached.

Exit criteria for the spike and for each phase are in [12-roadmap.md](12-roadmap.md).

## CI

The existing CircleCI job (`npm run test:ci`, then `npm run build`) runs everything except the
device soak. Simulated-night tests are tagged `@slow` but still run in CI (they take seconds).
