# 09 · Risks, decisions and open questions

L = likelihood, I = impact (L/M/H).

## Risks

| # | Risk | L | I | Mitigation |
|---|---|---|---|---|
| NR1 | iOS kills or silences background recording (interruptions, memory, OS changes) | M | H | N0 spike first; handle every interruption; gaps logged honestly; Live Activity keeps the user aware (02) |
| NR2 | App Review rejects always-on mic in background | M | H | Clear purpose string, visible recording state, Live Activity, review notes + video; precedent apps (SnoreLab, Sleep Cycle) (02, 07) |
| NR3 | Samsung/Android kills the FGS overnight | M | H | FGS type microphone, battery-optimisation exemption prompt with Samsung-specific guide, watchdog + gap log (02) |
| NR4 | Play rejects the FGS microphone declaration | L | H | Declaration + demo video; recording is user-started and visible (02) |
| NR5 | Model not good enough in real bedrooms | H | H | Licensed bedroom data, augmentation, fixed eval set, labels + suppression (04) |
| NR6 | Paid app ships with NC-licensed data or weights | M | H | Licence manifest; NC = build fails; legal review on teachers (04) |
| NR7 | "Who snored" wrong → trust and relationship damage | M | H | "Not sure yet" state; confidence words; easy relabel; playful tone; two-phone mode for exactness (03) |
| NR8 | Recording a partner without consent; clip shared against their will | M | H | Consent step, per-person share gate, talk clips not shareable by default, pause per person (07) |
| NR9 | Medical claim creep in copy or marketing | M | H | Wording rules from web 01; marketing review checklist; no apnea words anywhere (07) |
| NR10 | Two-phone Δ too small in real rooms | M | M | Calibration step; N3/N4 measurements; signature fallback (03) |
| NR11 | Rust + UniFFI build complexity (XCFramework, AAR, WASM) slows iteration | M | M | CI from day one; small FFI surface; cargo-swift / uniffi templates (01) |
| NR12 | Battery drain unplugged → bad reviews | M | M | CPU budget, SNR gate, no screen; "plug in" nudge; measure per release (02) |
| NR13 | Viral share cards don't spread (funny once, not twice) | M | M | Weekly scoreboard as the habit; partner invite as the core loop (06) |
| NR14 | Big players copy the couples feature (Sleep Cycle, SnoreLab) | M | M | Speed, two-phone exactness, couple-first brand (06) |
| NR15 | GDPR: health-like data, partner as data subject | M | M | On-device by default; no server copy; DPIA before sync; clear deletion (07) |
| NR16 | Two native UIs double the UI work | H | M | Thin UIs over core view models; ship iOS first if needed (Adam's phones are both, so beta both) |
| NR17 | Sleep Cycle already ships "Who's Snoring?" (label-and-learn) and two-phone linking | H | H | Compete on exactness (two-phone Δ, stereo), share cards, couple-first plan and scoreboard, honesty; move fast (06) |
| NR18 | Some interruptions cannot recover without the user (iOS media reset, call while backgrounded, Android reboot) | H | M | "Tap to resume" notification; gap with cause; morning report explains (02) |
| NR19 | Silent mic with no OS event (reported iOS 27 power-save) | L | H | Flat-signal watchdog → gap `silentInput`; N0 checks on iOS 26/27 (02) |
| NR20 | No commercially licensed bedroom snore dataset exists | H | M | Volunteer couples programme; FSD50K CC0/BY clips; augmentation (04) |
| NR21 | Snore-detection patents | L | H | Freedom-to-operate check before launch (04) |

**Top five:** NR1, NR5, NR17, NR7/NR8 (trust and consent, treated as one), NR3.

## Decisions (native)

| # | Decision | Alternatives | Why |
|---|---|---|---|
| ND1 | SwiftUI + Compose, Rust core via UniFFI | KMP; Flutter; React Native; Capacitor | Native feel and OS features; Rust for DSP/ML and WASM (01) |
| ND2 | Inference in Rust with `tract` behind a `Classifier` trait | ORT everywhere; Core ML + LiteRT | One runtime, no C++ builds, tiny model; trait keeps the door open (01, 04) |
| ND3 | SQLite owned by core | Core Data/Room per platform | One schema, one migration path, same queries for analytics |
| ND4 | Clips as AAC .m4a, encoded natively | WAV; Opus | Universal playback and sharing; small (01) |
| ND5 | Two-phone mode records alone, compares in the morning | Live BLE/Wi-Fi link at night | Background links are unreliable on iOS and cross-platform (03) |
| ND6 | 10 Hz level envelope stored every night | Events only | Enables alignment and second-by-second comparison; tiny; no words (03) |
| ND7 | Relay sees only ciphertext | Plain server sync | Privacy promise; smaller GDPR surface (03, 07) |
| ND8 | No account at first run | Sign-up first | Zero friction; account only for sync/backup later (05) |
| ND9 | Train v2 model only on commercially licensed + own data | Keep ESC-50 model; fine-tune AudioSet models | ESC-50 is NC; AudioSet audio is grey (04) |
| ND10 | Couples plan: one subscription covers both paired phones | Per-person pricing | Removes friction from the invite loop (06) |

## Open questions for Adam

1. **Name and brand**: keep "audiochi" or a new couple-first name for the store?
2. **Developer accounts**: personal or organisation (company)? Organisation avoids Play's
   12-tester closed-test rule and looks better for a health-adjacent app (07).
3. **Volunteer data**: OK to recruit 20–50 couples (friends first) to record and label for the
   model, with a written consent form?
4. **iOS first or both at once?** Recommendation: both, since the two-phone mode and Adam's
   own household need iPhone + Samsung.
5. **Web app's future**: keep `/sleep` as a free demo (WASM core) or retire it after N2?
6. **Budget for a privacy lawyer** (2–4 hours) before the beta: consent text, GDPR roles,
   teacher-model question.
7. **Pricing test**: is a free tier with "who snored" for 7 days of history the right gate,
   or should two-phone mode be the paid feature? (06)
