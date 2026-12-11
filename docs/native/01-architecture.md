# 01 · Architecture

## The decision

| Layer | Choice | Why |
|---|---|---|
| iOS UI and platform | SwiftUI + Swift (AVAudioEngine, ActivityKit, WidgetKit, App Intents) | Best feel, first access to new OS features (Live Activities, widgets, Watch) |
| Android UI and platform | Jetpack Compose + Kotlin (AudioRecord/Oboe, foreground service, Glance widgets) | Same reasons; Samsung quirks need native control |
| Shared core | **Rust**, bound with **UniFFI** (Swift + Kotlin), **wasm-bindgen** for web | One detection result on every platform; no GC in the audio path; compiles to WASM |
| Model runtime | Behind a `Classifier` trait. First choice: **tract** (pure Rust ONNX). Fallback: ONNX Runtime | One runtime on iOS, Android and WASM; no C++ toolchain; tiny model does not need an NPU |
| Records | **SQLite** owned by the Rust core (`rusqlite`, bundled) | One schema and one migration path; real queries; easy export |
| Clips | Rust picks and cuts; native encodes **AAC-LC in .m4a** | Plays and shares everywhere; native encoders are fast and power-cheap |
| Sync (later) | Rust change log + hybrid logical clock, end-to-end encrypted relay | Couples need a shared morning; server never sees plain data |

### Why Rust and not Kotlin Multiplatform

KMP is the strongest alternative. It was weighed and loses here, narrowly.

| Question | Rust + UniFFI | Kotlin Multiplatform |
|---|---|---|
| Same numbers on iOS, Android, web | Yes: one binary logic, no GC, deterministic floats with care | Yes on JVM/Native; web via Kotlin/Wasm is younger |
| Real-time audio path (100 ms blocks, 8 h) | No GC pauses, no allocations after start | Kotlin/Native GC in the hot path; workable but needs care |
| Web app stays alive | WASM is first class (`wasm-bindgen`, small output) | Kotlin/Wasm works; bigger runtime, fewer audio/ML libs |
| On-device ML in shared code | `tract`, `ort`, `candle`, DSP crates (`rustfft`, `rubato`) | Few options; usually call back to native |
| Swift ergonomics | UniFFI emits idiomatic Swift (async, enums, records) | Objective-C header today; Swift export still maturing |
| Android ergonomics | UniFFI Kotlin + JNA; fine, slightly heavier | Native, best possible |
| Team skill | New language to own | Kotlin already needed for Android |
| Shared UI option | None (by design: two native UIs) | Compose Multiplatform could share UI |

State of play (Dec 2026):
- UniFFI 0.33, MPL-2.0, "ready for production" but pre-1.0. Shipped in Firefox
  (application-services), Element X (matrix-rust-sdk), Bitwarden (sdk-internal).
  https://github.com/mozilla/uniffi-rs
- KMP Swift export is **Beta** (Kotlin 2.5+, iOS 18+).
  https://kotlinlang.org/docs/native-swift-export.html
- Compose Multiplatform for iOS is stable since 1.8.0 (May 2025).

The deciding points:
1. **The core is signal processing and a model**, not business forms. Rust is the better
   language for that, and the same core must run in the browser.
2. **Bit-for-bit agreement** matters: two phones in one bedroom compare levels and events.
   One implementation removes a whole class of "iPhone says X, Samsung says Y" bugs.
3. We want two native UIs anyway, so KMP's best feature (shared Compose UI) is not used.

Revisit if: Swift export in KMP and Kotlin/Wasm mature and the team becomes Kotlin-only,
or if UniFFI maintenance stalls. The FFI surface is small (below), so a later switch costs
weeks, not months.

## What lives where

```
┌──────────── SwiftUI app ────────────┐   ┌────────── Compose app ───────────┐   ┌── Web (Next.js) ──┐
│ Screens, widgets, Live Activity,    │   │ Screens, Glance widgets,         │   │ /sleep pages      │
│ Watch, HealthKit, share sheet,      │   │ FGS notification, Health Connect,│   │ AudioWorklet      │
│ AVAudioEngine capture, AVAudioSession│  │ AudioRecord capture, FGS, Doze   │   │ IndexedDB/OPFS    │
│ AAC encode, video card render       │   │ MediaCodec AAC, video card       │   │ WebCodecs (opt.)  │
└───────────────┬─────────────────────┘   └───────────────┬──────────────────┘   └────────┬──────────┘
                │ UniFFI (Swift)                          │ UniFFI (Kotlin/JNA)           │ wasm-bindgen
┌───────────────▼─────────────────────────────────────────▼──────────────────────────────▼──────────┐
│ Rust core  (crates below)                                                                          │
│  config · dsp (resample, log-mel, envelope) · classify (trait + tract) · detect (floor, gate,      │
│  smooth, hysteresis, events, onsets, episodes) · session (pure state machine → effects) ·         │
│  analytics (night, trends, tag effects) · couples (labels → signature, two-phone attribution,     │
│  scoreboard) · clips (policy, cut) · store (SQLite, migrations, export) · sync (log, HLC, crypto) │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

| Concern | Rust core | Native shell |
|---|---|---|
| Mic capture, audio session, route changes | — | Yes |
| Keeping the process alive (background audio, FGS) | — | Yes |
| Resample, ring buffers, noise floor, SNR gate | Yes | — |
| Features (log-mel) and model inference | Yes (`Classifier` trait) | Optional faster `Classifier` impl |
| Events, episodes, minute stats, gaps | Yes | — |
| Session state machine | Yes: pure transitions, returns effects | Runs the effects (start mic, stop, notify) |
| Timers and wall clock | Clock passed in with each block | Provides time |
| Clip choice and PCM cut | Yes | AAC encode + file write |
| Storage of records | Yes (SQLite file path given by native) | Picks the path, backup flags |
| Analytics, couples logic, scoreboard | Yes | Renders view models |
| Share card (video) | Text and layout data | Rendering (AVFoundation / Media3 Transformer) |
| Pairing, sync transport | Crypto, message format, merge | Camera (QR), network, BLE if used |
| Health / widgets / Watch | Summary values | Platform APIs |

Rule: **the core never calls the OS**. Anything platform-specific comes in through a
foreign trait (UniFFI "callback interface") or as plain data.

## The FFI surface (kept small)

Hot path: one call per 100 ms block. Everything else is rare.

```rust
// Created once per app start.
#[uniffi::export]
fn open_core(db_path: String, config_overrides: String) -> Result<Arc<Core>, CoreError>;

impl Core {
    // Night lifecycle. Returns effects for the shell to run.
    fn arm(&self, device: DeviceInfo, now: Instant) -> Vec<Effect>;
    fn push_block(&self, pcm: Vec<f32>, device_rate: u32, at: Instant) -> Vec<Effect>; // ~10/s
    fn on_platform(&self, ev: PlatformEvent, at: Instant) -> Vec<Effect>; // interruption, route, power
    fn stop(&self, reason: StopReason, at: Instant) -> Vec<Effect>;

    // Morning and history. Return view models, not raw tables.
    fn night_report(&self, night_id: NightId) -> Result<NightReport, CoreError>;
    fn scoreboard(&self, days: u32) -> Scoreboard;
    fn label(&self, event_id: EventId, verdict: Verdict) -> Result<(), CoreError>;

    // Couples.
    fn pairing_offer(&self) -> PairingOffer;              // goes into a QR code
    fn pairing_accept(&self, offer: PairingOffer) -> Result<Couple, CoreError>;
    fn import_partner_night(&self, blob: Vec<u8>) -> Result<AttributionResult, CoreError>;
    fn export_night_for_partner(&self, night_id: NightId) -> Vec<u8>; // encrypted
}

enum Effect {
    StartCapture { preferred_rate: u32 },
    StopCapture,
    WriteClip { clip_id: ClipId, pcm: Vec<i16>, rate: u32 },   // shell encodes AAC
    Notify(UserNotice),                                         // e.g. "mic was interrupted"
    UpdateLiveStatus(LiveStatus),                               // Live Activity / FGS text
    ScheduleWake { at: Instant, why: String },
}
```

Notes:
- UniFFI copies `Vec<f32>` across the boundary. 1600 floats ten times a second is ~64 KB/s:
  negligible. Do not optimise this before measuring.
- `Instant` is `{ wall_ms: i64, mono_ns: u64 }`. Wall time for records, monotonic for cadence.
- The core is `Send + Sync`; the shell calls it from one serial audio queue/thread. Reports
  can be read from a second connection (SQLite WAL mode).
- Web: same `Core` behind `wasm-bindgen`, with a `JsStore` trait implementation over
  IndexedDB, or SQLite-wasm on OPFS (decide in N1).

## Crates

| Crate | Content | Depends on |
|---|---|---|
| `sleep-config` | Defaults, validation, version + hash (port of `core/config`) | — |
| `sleep-dsp` | Streaming resampler, ring buffers, level meter, log-mel, 10 Hz envelope | — |
| `sleep-classify` | `Classifier` trait, `tract` impl, model metadata, open-set score | dsp |
| `sleep-detect` | Floor, gate, label map, smoother, hysteresis, events, onsets, episodes | config, dsp |
| `sleep-session` | Pure transition table, watchdog, gaps, effects | detect |
| `sleep-store` | SQLite schema, migrations, repos, export/import | — |
| `sleep-analytics` | Night summary, trends, heatmap, bootstrap tag effects | store |
| `sleep-couples` | Signatures from labels, two-phone alignment and attribution, scoreboard | detect, store |
| `sleep-sync` | Change log, HLC, X25519 + XChaCha20-Poly1305 envelopes | store |
| `sleep-ffi` | UniFFI exports (iOS/Android) | all |
| `sleep-wasm` | wasm-bindgen exports (web) | all except store impl |

The JS engine in `src/sleep/` is the reference. Port module by module with its tests as
golden tests: feed the same PCM fixtures into JS and Rust and compare events and minutes.

## Data model (SQLite)

IDs are UUIDv7 (time ordered, safe to merge across phones). Times are UTC epoch ms plus the
IANA zone. Every row that can sync has `hlc` and `origin_device`.

| Table | Key columns | Notes |
|---|---|---|
| `person` | id, role (`me`/`partner`), display_name, color | Partner exists even without a second phone |
| `couple` | id, my_person, partner_person, shared_key_id, paired_at | Created at pairing |
| `device` | id, person_id, platform, model, mic_gain_offset_db | Calibration lives here |
| `night` | id, night_of, couple_id | One per date per couple; groups sessions from both phones |
| `session` | id, night_id, device_id, start, end, end_reason, config_hash, model_version | One per phone per recording |
| `minute` | session_id, t, floor_db, leq_db, l10_db, max_db, covered_sec, class seconds… | Same fields as web (06) |
| `envelope` | session_id, chunk_start, bytes | 10 Hz level, 1 byte per sample (≈ 290 KB/night). Used for two-phone alignment |
| `event` | id, session_id, start, end, cls, peak_p, mean_p, peak_snr_db, band, embedding (blob) | |
| `episode` | id, session_id, start, end, regular, median_period_sec | |
| `gap` | id, session_id, start, end, cause | Honesty rules unchanged |
| `attribution` | event_id, person_id, method (`label`/`signature`/`two_phone`/`stereo`), confidence | Many methods may vote; report shows the winner |
| `label` | event_id, verdict (`me`/`partner`/`not_this`/`other:<name>`), by_person, at | Labels from either partner |
| `signature` | person_id, cls, prototype (blob), n, updated_at | Per-person learned snore/talk signature |
| `clip` | id, event_id, path, codec, duration_ms, starred, expires_at, shared_at | |
| `tag`, `night_tag` | | As web |
| `config_version` | hash, json | Reports name the rules used |
| `change_log` | seq, table, row_id, hlc, op | For sync (later) |

Migrations are forward only, numbered, run in Rust at `open_core`, tested against fixture
databases from every released schema.

## Clip format

| Option | Size (10 s mono) | Plays everywhere | Share/video | Verdict |
|---|---|---|---|---|
| WAV 16 kHz 16-bit (web today) | 320 KB | Yes | Needs encode | Keep for web only |
| AAC-LC 32 kHz ~48 kbps, .m4a | ~60 KB | Yes (iOS, Android, browsers, WhatsApp) | Muxes straight into MP4 | **Choose** |
| Opus in Ogg/CAF | ~30 KB | Mostly; older iOS share targets weak | Needs remux | No |

- Capture clip audio at 32 kHz (better laughs on the share card); the model still gets 16 kHz.
- Pre-roll ring stays in Rust; Rust emits `WriteClip` with PCM; Swift (`AVAudioFile`/
  `AVAssetWriter`) or Kotlin (`MediaCodec` + `MediaMuxer`) writes the file.
- Files live in the app's private container, excluded from iCloud/Google backup unless the
  user opts in.

## Sync (later, not in v1)

- v1: no account. The couple's two phones exchange **one small encrypted blob per night**
  in the morning (see [03-two-phone.md](03-two-phone.md)). That is enough for attribution and
  the scoreboard.
- v2: optional account for backup and new-phone restore. The server stores encrypted change
  log entries per couple. Merge rules: rows from devices are append-only; labels and tags are
  last-writer-wins by HLC. No CRDT library needed for this shape of data.
- Clips never sync unless the user taps Share or turns on backup.

## Testing strategy (carried over)

- Golden tests: JS engine and Rust core on the same PCM fixtures must agree (events within
  one hop, minute stats within 0.1 dB).
- Simulated nights (port `__sim__/`) run in `cargo test` in seconds.
- Property tests (`proptest`) for event builder and hysteresis, as on web.
- FFI smoke tests in XCTest and Android instrumented tests: open core, push 10 min of fixture
  audio, read report.
- Device soak: 3 full nights per platform per release candidate (02).
