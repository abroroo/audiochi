# 08 · Milestones: from web prototype to store launch

Sizes assume one strong developer with AI help, full time. "w" = weeks.
Each milestone ends only when its exit criteria are met on Adam's iPhone 14 Pro and Samsung.

The web app (`/sleep`, M0–M3 done) stays the playground for detection and UX ideas until N2.

## Overview

| # | Milestone | Size | Runs in parallel with |
|---|---|---|---|
| N0 | Native survival spike (both phones, locked screen) | 1 w | — |
| N1 | Rust core port + golden tests + WASM | 4 w | N3 data work |
| N2 | Native shells: one-tap night, report, labels, clips | 5 w | N3 |
| N3 | Model v2: licensed data, bedroom retrain | 6 w (part time) | N1, N2 |
| N4 | Couples: signatures, pairing, relay, two-phone attribution, scoreboard | 4 w | — |
| N5 | Share card, widgets, Live Activity polish, accessibility | 3 w | — |
| N6 | Paywall, privacy, store prep, closed beta | 3 w | — |
| N7 | Launch (staged) | 1 w + | — |
| | **Total** | **~6 months** calendar | |

## N0 · Native survival spike (1 w)

Goal: prove a locked phone records all night on both platforms before building anything.

- Minimal Swift app: `AVAudioSession(.playAndRecord or .record)`, background audio mode,
  `AVAudioEngine` input tap, log RMS + lifecycle every 30 s to a file. Handle interruptions,
  route changes, media services reset.
- Minimal Kotlin app: foreground service type `microphone`, `AudioRecord` 16 kHz, same log.
  Test with Samsung battery settings at default.
- Morning page in each: coverage timeline, battery curve, gap list.

Exit:
- 3 nights per phone, screen locked, **not** charging on one of them: coverage ≥ 99 %.
- Battery used per night measured (target ≤ 10 % unplugged, see 02).
- A call, an alarm, Siri/Bixby, and playing music in another app at 2 am: each one logged and
  recovered (or clearly reported as a gap).
- Decision recorded: stereo capture available on both phones (y/n).

## N1 · Rust core port (4 w)

- Workspace with crates from [01](01-architecture.md). Port config, dsp, detect, session
  transitions, analytics from `src/sleep/` with their tests.
- `tract` inference of the current model; compare logits with onnxruntime-web (tolerance 1e-3).
- Golden tests: JS engine vs Rust on 5 recorded fixture nights.
- UniFFI bindings build for iOS (XCFramework, arm64 + sim) and Android (AAR, arm64-v8a +
  x86_64). CI builds both on every push.
- `sleep-wasm`: replace the web detection pipeline behind its existing interfaces (optional
  but cheap proof that web stays alive).

Exit: golden tests pass; 8 h simulated night under 10 s in `cargo test`; core binary
≤ 6 MB per arch (model excluded); XCTest + Android smoke tests green.

## N2 · Native shells MVP (5 w)

- SwiftUI and Compose apps: onboarding, one-tap night, night screen, stop, report, review
  strip with Me/Partner/Not this, clips (AAC), tags, settings, delete all, export.
- iOS: Live Activity with stop; Control Center control; App Intent "Start night".
- Android: FGS notification with stop; Quick Settings tile.
- SQLite via core. Crash and launch recovery (port of `launchRecovery`).
- Stereo direction spike (3 days max, see 03 B).

Exit: 7 nights each on both phones, all with reports; ≥ 20 clips labelled; snore precision
written down (as web M3 exit); no crash in 14 nights.

## N3 · Model v2 (6 w part time, starts with N1)

See [04-model.md](04-model.md).
- Licence audit and dataset manifest (every file with its licence).
- Bedroom augmentation pipeline (room impulse responses, fans, distance, phone mic response).
- Train small model; export ONNX; int8 if tract supports it, else fp16/fp32.
- Evaluation set: Adam's nights (consented) + volunteers, labelled.

Exit: on the bedroom eval set, snore F1 ≥ ESC-50 model + 10 points; false snore minutes from
fans/pets/partner talk ≤ 1 per night median; licence manifest has zero NC/unknown items.

## N4 · Couples (4 w)

- Signatures from labels; logistic head; "not sure yet" logic.
- Pairing via QR + key confirmation; relay service; morning exchange.
- Envelope alignment and Δ-dB attribution; calibration step.
- Weekly scoreboard on both phones.

Exit: on 5 two-phone nights with known snorer (labelled by Adam), two-phone attribution
≥ 90 % correct on events heard by both; signature-only ≥ 75 % after 10 labels per person.

## N5 · Share and surfaces (3 w)

- "Caught you" video card (9:16 + square), consent gate, share sheet.
- Widgets (iOS + Glance), Lock Screen widget, scoreboard notification.
- Accessibility pass (Dynamic Type max, VoiceOver/TalkBack audit, captions).

Exit: card renders in < 3 s on both phones; 5 people outside the project share one without
help; accessibility audit has no blockers.

## N6 · Paywall, privacy, store prep, beta (3 w)

- Subscriptions (StoreKit 2, Play Billing; RevenueCat or own server-side receipt check).
- Couples plan: one purchase unlocks both paired phones (see 06).
- Privacy policy, App Privacy labels, Play Data safety, Play FGS microphone declaration with
  demo video, App Review notes explaining overnight recording.
- TestFlight external beta; Play **closed test with ≥ 12 testers for 14 days** (required for
  new personal developer accounts, see 07).

Exit: 30 beta couples, ≥ 60 % of them use it 3+ nights in week 1; crash-free nights ≥ 99 %;
both stores approve the build.

## N7 · Launch (1 w, then ongoing)

- Staged rollout (Play 10 % → 100 %; App Store phased release).
- Launch content: 10 funny (consented, staged) share cards for social.
- Watch: nights completed / nights started, morning open rate, labels per morning, shares per
  week, invites sent → paired, trial → paid.

## What can be cut if time is short

| Cut | Cost of cutting |
|---|---|
| WASM web build | Web keeps the JS engine; numbers may drift apart |
| Stereo spike | Lose a possible one-phone exact mode |
| Widgets | Less daily presence; launch still fine |
| Relay (use local-network morning sync) | Both apps must be open on the same Wi-Fi |

Do **not** cut: N0, golden tests, licence audit, consent flows.
