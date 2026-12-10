# Sleep sound logger: implementation plan

The audiochi sleep logger listens through the night on a phone, logs snoring, coughing, sleep
talk and other bedroom sounds on the device, keeps a few short clips, and shows a morning
report and month-long trends. It reuses audiochi's on-device classifier, its open-set
("unknown") score and its few-shot prototypes.

This folder is the plan. Implementation should follow it in order, and change the plan here
first when reality disagrees with it.

## Goal

- Run one whole night (8 h or more) on a charging phone and lose no data silently.
- Report honestly: every minute the app was not really listening is shown as a coverage gap.
- Keep the analytics for at least a month, all on the device.
- Keep it easy to change: thresholds, labels, storage backend and platform (web today,
  Capacitor later) all sit behind config and interfaces.

## Scope

| In scope (MVP and later phases) | Not in scope |
|---|---|
| `/sleep` route in the existing Next.js app, installable PWA | Native app at launch (Capacitor is the upgrade path) |
| Screen-on, charging, app-in-foreground recording mode | Recording with the screen locked on the web (impossible on iOS) |
| Snore, cough, talk, breathing, alarm, other/unknown | Medical claims, sleep apnea, breathing pauses, sleep stages |
| Morning report, clips, feedback, tags, month trends | Cloud accounts and sync (possible later behind the storage adapter) |
| Export and import of all data | Partner attribution by voice (research problem, see open questions) |

## Architecture at a glance

```
 UI thread                                                    Worker thread
 ┌──────────────────────────── React (thin) ─────────────────┐
 │ /sleep pages ── hooks (useSleepSession, useNightReport) ── │
 └───────────────▲───────────────────────┬───────────────────┘
                 │ bus events            │ commands
 ┌───────────────┴───────────────────────▼───────────────────┐   ┌─────────────────────┐
 │ Session supervisor (state machine) + watchdog + gap log   │   │ inference.worker    │
 │   │            │               │              │           │   │  ORT wasm, 1 thread │
 │ capture     detect pipeline  minute agg.   clip recorder ─┼──▶│  classify(window)   │
 │ (Worklet) ─▶ floor→SNR→model→labels→smooth→events→episodes│◀──│  → logits, embed.   │
 │   │                            │              │           │   └─────────────────────┘
 │ platform adapters (keepAwake, power, capture source)      │
 └───────────────────────────────┬───────────────────────────┘
                                 ▼
                 storage adapter: IndexedDB (records) + OPFS (clips)
```

- The engine (`src/sleep/`) is plain JavaScript with no React. Modules talk through a small
  event bus and take their dependencies (clock, storage, worker, config) as arguments.
- React only renders state and sends commands.
- Inference runs in a Web Worker, so the night screen never stutters and timers on the UI
  thread stay light.

## Documents

| File | What it covers |
|---|---|
| [01-product.md](01-product.md) | Users, features, MVP vs later, metric definitions, wording |
| [02-platform.md](02-platform.md) | Browser limits (with sources), supported mode, Capacitor path |
| [03-architecture.md](03-architecture.md) | Modules, interfaces, bus, worker boundary, config, adapters |
| [04-session-states.md](04-session-states.md) | Supervisor state machine, recovery, gap logging |
| [05-audio-and-detection.md](05-audio-and-detection.md) | Capture graph, detection pipeline, all parameters |
| [06-data-model.md](06-data-model.md) | Stores, schemas, migrations, retention, size, export |
| [07-ui.md](07-ui.md) | Screens, flows, every UI state, accessibility |
| [08-analytics.md](08-analytics.md) | Night report and trends maths, honesty rules |
| [09-edge-cases.md](09-edge-cases.md) | Exhaustive edge cases with expected behaviour |
| [10-code-structure.md](10-code-structure.md) | Folder tree, conventions, import rules |
| [11-testing.md](11-testing.md) | Test strategy, simulated nights, device soak checklist |
| [12-roadmap.md](12-roadmap.md) | Phases, milestones, exit criteria, PR-sized tasks |
| [13-risks-and-decisions.md](13-risks-and-decisions.md) | Risks register, decisions log, open questions |

## How to use these docs

1. Read this file, then [12-roadmap.md](12-roadmap.md) to see the phase you are in.
2. Each roadmap task names the docs and sections it depends on. Read those before coding.
3. Names are shared across docs: state names (04), module paths (10), config keys (05) and
   store names (06). Use them exactly; if one must change, change it everywhere in one PR.
4. Numbers in these docs are **defaults in config**, never constants in code.
5. New decisions go into the log in [13-risks-and-decisions.md](13-risks-and-decisions.md).
