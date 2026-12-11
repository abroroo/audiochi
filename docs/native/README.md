# Native sleep sound logger: long-term plan

A sleep sound logger **for couples**. It answers "who snored, you or your partner?",
makes funny shareable "Caught you" clips (with consent), and keeps a weekly couple
scoreboard. Wellness only, on-device, privacy first.

The web version (`docs/sleep/`, code in `src/sleep/`) is the working prototype and the
reference implementation. This folder plans the native apps that follow it.

## The plan in ten lines

1. **SwiftUI (iOS) + Jetpack Compose (Android)** for UI and platform work.
2. **Rust core** (detection, analytics, couples logic, config, SQLite storage, sync crypto),
   bound with **UniFFI**; the same core builds to **WASM** so the web app stays alive.
3. Model inference inside Rust behind a `Classifier` trait (`tract` first, ONNX Runtime fallback).
4. Recording starts **in the app**, then runs **all night with the screen locked**
   (iOS background audio; Android microphone foreground service).
5. Two-phone mode: **each phone records alone; they compare in the morning** using a 10 Hz
   loudness envelope and an encrypted relay. No live link at night.
6. One-phone mode: Me/Partner labels → per-person signature; stereo direction as a spike.
7. **Model v2 on commercially licensed data only** (ESC-50 is NC) + own volunteer nights.
8. Free tier delivers the verdict and the card; **Couples Plus covers both phones**.
9. Consent from both sleepers; talk clips are the legal hot spot; no medical words anywhere.
10. ~6 months from now to store launch, starting with a 1-week native survival spike.

## Documents

| File | What it covers |
|---|---|
| [01-architecture.md](01-architecture.md) | Rust vs KMP decision, what lives where, FFI surface, crates, SQLite model, clip format, sync |
| [02-background-recording.md](02-background-recording.md) | iOS audio session and App Review, Android FGS rules by version, Samsung, battery budget |
| [03-two-phone.md](03-two-phone.md) | Attribution methods, envelope alignment, clock sync, pairing, transports, privacy |
| [04-model.md](04-model.md) | Licensed datasets, teachers, bedroom retraining, on-device learning, speaker models |
| [05-ux.md](05-ux.md) | First run, one-tap night, morning answer, share card, scoreboard, widgets, accessibility |
| [06-growth-and-business.md](06-growth-and-business.md) | Competitors, positioning, growth loops, pricing |
| [07-privacy-and-legal.md](07-privacy-and-legal.md) | Recording a partner, GDPR, store labels, wellness vs medical, security |
| [08-milestones.md](08-milestones.md) | N0–N7 with sizes and exit criteria |
| [09-risks-and-questions.md](09-risks-and-questions.md) | Risks, decisions (ND1–ND10), open questions for Adam |

## Most important findings

1. **Sleep Cycle already has "Who's Snoring?"** (label-and-learn, one phone, Premium) and
   links two phones. "Who snored" alone is not a moat; exactness, sharing and the couple
   plan are (06).
2. **Recording must start with the app on screen** on both iOS and Android 14+. Widgets and
   shortcuts must open the app. Some failures (iOS media reset, Android reboot) need a tap
   to resume (02).
3. **No commercially licensed bedroom snore dataset exists.** FSD50K CC0/BY + coughs from
   COUGHVID/Coswara + our own volunteer nights. AudioSet-trained weights are a grey zone (04).
4. **Live phone-to-phone links at night are not reliable** iPhone ↔ Android (a backgrounded
   iPhone is invisible to Android BLE). Compare in the morning instead (03).
5. **Talk clips, not snores, carry the legal risk** (California PC 632, German § 201 where
   passing on is its own offence). Consent and a share gate are core features (07).

## Relation to the web plan

- Metric names, honesty rules, wording rules and config keys from `docs/sleep/` carry over.
- The JS engine is the golden reference for the Rust port (01, "Testing strategy").
- New decisions are logged as ND-numbers in [09](09-risks-and-questions.md).
