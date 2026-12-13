# 13 · Risks, decisions and open questions

## Risks register

Likelihood and impact: L = low, M = medium, H = high.

| # | Risk | L | I | Mitigation |
|---|---|---|---|---|
| R1 | iOS stops the mic when the screen locks or the app is backgrounded | H | H | Supported mode is screen-on; wake lock; gaps logged; M0 measures it; Capacitor path (02) |
| R2 | Wake lock refused or released (Low Power Mode, iOS PWA bugs before 18.4) | M | H | Re-acquire on visibility and timer; warnings; Auto-Lock "Never" instructions |
| R3 | ESC-50 model transfers poorly to bedroom audio (reverb, distance, fans) | H | H | Noise floor + SNR gate, label collapse, periodicity episodes, feedback prototypes, later retraining (12, M6) |
| R4 | False positives from partner, pets, fans (user trust) | H | M | Episodes required for metrics, review clips, Partner / Not this labels, honest confirmed % |
| R5 | Storage eviction or loss (not persisted, Safari tab vs PWA split) | M | H | `persist()`, install-first onboarding, export reminders, eviction detection message |
| R6 | Battery drain / heat if not charging or under a pillow | M | M | Charging check, black screen, auto stop at `power.stopBelowPct`, placement guide |
| R7 | Timer throttling skews cadence (today's `setInterval` approach) | H | M | Cadence from audio sample counts; watchdog on clock; inference in a worker |
| R8 | Per-window allocations and React re-renders over 28k windows (today's hook) | H | M | Buffer pools, no allocation per window, no React state per window; perf tests (11) |
| R9 | Three AudioContexts on one stream (today's Instrument) | M | M | Sleep engine uses exactly one context and one worklet |
| R10 | Fixed `QUIET_DB −55` drops soft snoring | H | M | Relative SNR gate over adaptive floor, plus sampled quiet windows |
| R11 | 5 s cooldown collapses long sounds into repeated single events | H | M | Event builder with durations, merge gaps and episodes |
| R12 | Storage errors swallowed (existing `saveSounds`) | M | H | Repos never swallow; `store/error` → warnings → safe stop |
| R13 | ORT wasm loaded from CDN fails offline at night | M | H | Self-host and precache wasm; checks verify cache before Start |
| R14 | Mid-night service-worker update breaks the running page | L | H | Never `skipWaiting` during a session; apply after stop |
| R15 | AudioContext stuck "interrupted" or silent while "running" (WebKit bugs) | M | M | Recreate context on visibility/tap; flat-signal watchdog |
| R16 | Medical or legal misread (apnea claims, recording others) | L | H | Wording rules, disclaimer, consent step, talk clips off |
| R17 | Clip storage grows past quota | M | M | Per-night cap, quotas, retention days, global MB cap |
| R18 | Config changes make old nights incomparable | M | L | Config version + hash per session; charts mark changes |
| R19 | Scope creep (many screens) delays a usable version | M | M | M3 exit = 7 real nights before trends work starts |

**Top five:** R1, R3, R5, R2, R8/R7 (treated as one: long-run performance).

## Decisions log

Short ADR entries. New decisions are appended; superseded ones are marked, not deleted.

| # | Decision | Alternatives | Why |
|---|---|---|---|
| D1 | Web PWA in the existing Next.js app | Flutter; native Swift/Kotlin; Capacitor first | Audio pipeline and on-device model already work in the browser; fastest path; Capacitor can wrap it later |
| D2 | Supported mode = screen on, charging, foreground | Promise locked-screen recording | The web cannot record with the iPhone locked (02); honesty over hope |
| D3 | Engine in plain JS, React as thin adapter | Keep logic in hooks like `useLiveClassifier` | Testable in Node, survives re-renders, reusable in a native shell |
| D4 | Inference in a Web Worker | Main thread | Keeps the night screen and timers responsive; isolates crashes |
| D5 | Cadence from audio sample count | `setInterval` | Throttled timers skew or stop; samples do not lie |
| D6 | One AudioContext + one worklet with two rings | Analyser node + separate contexts | Fewer resources; pre-roll for clips; consistent timing |
| D7 | WAV clips from our own ring buffer | MediaRecorder | Needs pre-roll; consistent across Safari/Chrome; simple to play |
| D8 | IndexedDB for records, OPFS for clips (IDB fallback) | localStorage; IDB only; SQLite wasm | Quota and performance; blobs out of structured clone; adapters keep it swappable |
| D9 | Relative loudness bands (SNR over floor) by default | dB SPL | Phones cannot be trusted for absolute SPL without calibration (NIOSH: https://www.cdc.gov/niosh/noise/about/app.html) |
| D10 | Snore metrics count episode members only | Count every snore window | Periodicity is the best cheap false-positive filter |
| D11 | Own metric names | SnoreLab-like "Snore Score" | Avoid copying; avoid false precision |
| D12 | Bootstrap CI + n-gating for tag effects | p-values; raw differences | Small n; honest uncertainty |
| D13 | Talk clips off by default | Keep all clips | Privacy of the sleeper and partner |
| D14 | Config versioned and stored per session | Constants in code | Thresholds will change; reports must say which rules applied |
| D15 | M0 spike before UI | Build the full app first | Platform survival is the biggest unknown (R1, R2) |
| D16 | Snore periodicity from 100 ms breath onsets inside snore events | Event onsets | 2-s windows at 1-s hop merge snores 3 s apart into one event; onsets keep the period measurable (M1) |
| D17 | Centred median smoother (detection runs one window behind) | Trailing median | Onsets land on the right window instead of one hop late (M1) |
| D18 | Dependency rules enforced by a Jest test | ESLint `no-restricted-imports` | Repo has no ESLint; Next 16 dropped `next lint` (M1) |
| D19 | ORT wasm copied to `public/ort/` at predev/prebuild, gitignored | Commit 15 MB wasm; CDN | Same origin for offline nights without bloating git (M1) |
| D20 | `clips.quota.talk` default 4 (was 0); `clips.keepTalk` (default false) still forces it to 0 | Keep 0 | With 0, turning keepTalk on (Adam wants talk clips) kept nothing; privacy default unchanged (M2) |
| D21 | Resume offer allowed until `session.morningHour` on the morning after `nightOf` (session zone) | "Local hour < morningHour" | The literal rule refused a kill at 23:30 relaunched at 23:40 (M2) |
| D22 | Own service worker `public/sleep-sw.js`, scope `/sleep`, built from `sw/swCore.js` with a content-hash version; spike route bypassed | next-pwa/serwist; scope `/` | Main audiochi pages stay uncontrolled; no new dependency; a new model or ORT build means a new worker, which waits for an idle page (R14) (M2) |
| D23 | `STORAGE_OK` resets the consecutive storage-error count | Count never resets | `store.maxConsecutiveErrors` means consecutive; five transient errors in a whole night must not stop it (M2) |
| D24 | Clip policy, ring and recorder injected into the session (`makeClipRecorder`) | session imports clips/ | Keeps session free of storage; simulated nights inject the same recorder (M2) |
| D25 | Int16 ring conversion without `Math.round` in the hot loop | Keep `Math.round` | Same result; ~50× faster under Jest's vm contexts (an 8 h simulated night went from 48 s to 2.6 s) (M2) |
| D26 | `clips.keepTalk` defaults on (config 1.2.0); onboarding asks about partners first | Keep off | Adam's answer: keep talk clips; consent step and Settings switch remain |
| D27 | Report at `/sleep/night?id=` (one static page) | `/sleep/night/[id]` | One shell page the service worker precaches, so a report opens offline |
| D28 | Resolved warnings are cleared (`CLEAR_WARNINGS`: plugged in, wake lock back, audio back, storage ok, visible); the list resets at each check and each new arm | Warnings accumulate | The night screen must show current problems, not history |
| D29 | Disclaimer names no condition ("cannot diagnose or rule out any condition") | Text with "sleep apnea" | Wellness-only wording rule; the screens are checked for medical terms |
| D30 | Screens read pure models from `src/sleep/view/`; engine services in `src/sleep/services/` | Logic in hooks | Same reason as D3: testable in Node, thin React |
| D31 | "Who snored" split and the home scoreboard count snore events by the person's own labels only (Me / Partner / not sure yet; "Not this" and "something else" leave the split); scoreboard = snore labels of the last 7 nights, hidden without Me/Partner labels | Guess the sleeper; count labels by date | No learning before M5; honest and explainable; labels carry their class so the scoreboard reads only events and labels |
| D32 | "Caught you" share: pure card model + layout in `view/shareCard.js`, drawn by `platform/cardDraw.web.js`, recorded live by `platform/cardVideo.web.js` (canvas.captureStream + MediaStreamAudioDestination + MediaRecorder, mp4 first, then webm); fallback PNG card + WAV; Web Share with files else downloads. Two taps: tap 1 creates/resumes the AudioContext and makes the card, tap 2 calls `navigator.share`. Card size and 15 s cap are view constants, not night config. | WebCodecs + a muxer dependency; one tap; sizes in config | No new dependency; iOS needs a gesture for audio and for the share sheet; keeps the per-session config hash a detection-rules hash; layout ports to native. |
| D33 | Share consent (`shareRule` in `view/shareCard.js`): no Share on speech (talk class, or a "something else" label naming a voice); clips not labelled Me need an explicit "They're OK with this" tap before anything is made; Me shares directly | A note only; share every class | Recording or sharing someone's words can be an offence (Germany §201 StGB; California needs all-party consent). Speech inside a snore or cough clip cannot be detected; the OK step covers others' clips |
| D34 | Installed = app display-mode, `navigator.standalone`, `android-app://` referrer or `start_url` `/sleep?src=pwa` (remembered per session); onboarding only for an empty store (any session marks it done); install step always has two ways on; diagnostics line in Settings › About | `display-mode: standalone` only; onboarding until the flag is set | Adam was asked to install although he had: the flag and one media query were not enough (out-of-scope installs, the Safari tab vs the icon). Never block a returning user; make the cause visible on the device |
| D35 | Records-first `/sleep` once a night exists: hero, 7-night strip, scoreboard, earlier nights, `/sleep/nights` (paged); sticky Start tonight opens the checks showing only issues | Keep the start card first; 14-night strip | Returning users come for their nights; 14 bars are ~25 px wide at 360 px, below 44 px targets |
| D36 | Wrapped story at `/sleep/wrapped?night=` / `?week=`: slides built by pure `view/wrapped.js`, `view/wrappedWeek.js`, `view/persona.js` (slides without data are dropped; week needs 3 nights in 7 days); drawn on a 9:16 canvas by `platform/slideDraw.web.js` for both the player and the video; words also in a live region; reduced motion drops the entrance animation; the opening tap unlocks one shared AudioContext (`platform/clipAudio.web.js`) and hold-to-pause suspends it | DOM slides and a separate video renderer; `<audio>` elements | One drawing for player and video keeps them identical; iOS only starts audio in a gesture, later starts on a running context work; suspending the context pauses story and clip together |
| D37 | "Share my wrapped": one ≤ 30 s 9:16 video on the shared recorder (`platform/recorder.web.js`, also used by the card, D32): clip slides carry their clip (≤ 8 s), other slides 3 s (down to 2 s) over a silent audio bed, no music; PNG of the outro as fallback. D33 applies: talk never, one "They're OK with this" ask when a clip is not labelled Me, or "Leave clips out" for a numbers-only video | Music bed; per-slide clips of any length; a picture per slide | Licensing; a story people will actually watch; one consent step covers the whole video |
| D38 | Per-minute spectrum on MinuteRecord (`spectrum`, 32 mel bands, mean dB, one byte each, base64); computed from capture blocks once a second on the main thread (`detect/spectrum.js`, model mel filters); config 1.3.0, DB schema v2 (no store change, old minutes valid) | Mean of the worker's log-mel; full-resolution spectrogram; Uint8Array field | The worker only sees windows above the SNR gate, so quiet minutes would have no spectrum; 21 KB a night; base64 survives IndexedDB and JSON export alike |
| D39 | Night landscape: pure grid `view/landscape.js` (≤ 480 rows, minutes merged for long nights; event rows tinted; gaps flat and dimmed; nights without spectra get loudness only at ≤ 45 % height and say so); three.js renderer in `platform/landscape*.web.js`, dynamically imported, two draw calls (one merged fill mesh, one line set), linear output colours, idle rotation off with reduced motion, paused offscreen/hidden, disposed on unmount; 2D heatmap without WebGL | Reuse `utility/ridgeline.js` as is (a live ring of 64 lines with bloom); bloom; one mesh per ridge | 480 ridges need merged geometry for 60 fps on a phone; bloom costs too much on mobile; never invent spectra |
| D40 | Wrapped "Your night as a mountain range": the landscape rendered offscreen (preserveDrawingBuffer, transparent) with a slow camera sweep and drawn into the slide canvas, so the player and the shared video show it; heatmap if no WebGL | Pre-rendered image; DOM overlay | Same drawing path as the other slides (D36), so the video gets it for free |
| D41 | Trends leave out short nights always and `poor` nights (coverage < 80 %) by default; a "Count them" toggle counts poor nights; the coverage chart keeps them (coverage is what makes them poor). Rolling median and IQR over the last 7 counted nights, drawn only from 3; the line breaks over gaps > 4 days | Calendar-day windows; hide poor nights | One rule everywhere (trends, tag effects, report "usual"); left-out nights stay visible as hollow dots, so nothing silently disappears |
| D42 | Trend chart x axis is one slot per calendar day (gaps stay gaps), with a strip of day marks under the axis; y from 0 for counts, 0–100 for shares, around the data for dBFS; mid ticks keep decimals; a dashed line where the detection config hash changes | Index-based x; auto-scaled y | Honest axes: an empty week must look empty, and a tick must not round 2.5 to 3 |
| D43 | Tag effects: difference of medians, 95 % bootstrap range (2000 resamples, mulberry32 seeded by tag id + metric, so stable between renders and independent of tag order); gated below 5 usable nights per side; "clear" only when the range excludes 0; wording "Associated, not proven"; effects only for snoring, coughs, talking | p-values; Welch t-test; effects for every metric | 08 rules; small, skewed nightly data suits a percentile bootstrap; seeding per tag keeps one tag's numbers from changing when another tag is added |
| D44 | Heatmap: rows are calendar days (blank = no recording, at most the newest 60), columns 21:00–09:00 local; cell = counted snoring ÷ listened minutes in that hour, hatched below 10 listened minutes; fixed scale (20+ min per listened hour = full colour); snore events attributed to the hour they start in; local hour cached per quarter hour | Colour relative to the range's max; split events across hours | A fixed scale lets two months compare; hatching keeps "not listening" apart from "quiet"; quarter-hour caching keeps half-hour zones right at ~50 Intl calls a night. No in-memory cache: one load per range change is fast enough at 60 nights |
| D45 | Who-snored trend = Me ÷ (Me + Partner) snore labels per night, shown only with ≥ 3 labelled snores; read from a new `labels.byClass("snore")` query | Include unlabelled events; guess | Labels are the person's own facts (D31); one or two labels are noise |
| D46 | Report "usual" = median of up to 7 usable nights before the night (not after), shown from 3 nights; tiles show "usual x" and a note says what usual means | Median of the last 7 nights including this one | Context, not a score; a night is compared to what came before it |
| D47 | ZIP export = store-only ZIP (`store/zip.js` writer, `store/unzip.js` reader, CRC-32 checked, no ZIP64, no new dependency): `export.json` (the JSON export plus the clip records) and `clips/<id>.wav` for every clip whose file exists. Import detects ZIP by magic bytes, writes clip files first, keeps event clip links only for clips now on the device, skips existing and expired unstarred clips | JSZip / fflate; deflate | WAV barely compresses; ~200 lines we test against the system `unzip`; clip files before records so a link never points at nothing |
| D48 | Tags manager: names trimmed, ≤ 24 characters, unique ignoring case (archived tags included); user tags get `tag_u<time><rand>` ids and kind `factor`; archive hides a tag when starting a night but keeps it on old nights and in trends; rename keeps the archive flag | Delete tags; free-form names | Old nights must keep their meaning; duplicates would split a tag's nights across two arms |
| D49 | Trends nav: header reads Tonight · Trends · Settings; the small "sleep" mark hides under 400 px so the links keep 44 px targets next to the title at 360 px. Ranges end last night on the device, or at the newest recorded night when later | A bottom tab bar | Keeps the existing header; no crowding at 360 px |
| D50 | Snoring time counts whole stretches: a stretch runs from the first to the last snore of an episode, pauses between breaths included (overlaps counted once; a snore outside an episode is its own stretch). It is the headline on the report, home, nights list and trends ("Snoring", in min); min/h becomes "Snoring rate" over the same time; seconds of sound stay as `snoreSoundMinutes` and loud % is still over sound. The report opens with a morning summary (snoring time, longest stretch, loudest moment with play, first snore, coughs, talk) and lists snore clips under their stretch. Exact spans: "45 s", "12 m 30 s", "1 h 12 m". Analytics version 2 | Keep min/h of sound as the headline | 10 minutes of snoring showed as 3–4 min of sound and as many unrelated 8-second rows, which read as "it only heard 8 s" |
| D51 | People in the room: "Me" plus up to 6 people, each a name (≤ 24 chars, unique ignoring case, not "me"/"you") and an optional relation (partner, roommate, sibling, child, parent, friend, other). Stored as the settings value `people.list` (so it travels in the export). A person label keeps verdict `partner` and adds `personId`; a label without one (made before D51) belongs to "Partner" (`p_partner`), created on first read. Clip rows: Me · each name · + Someone (add with name and relation, then label) · Not this · Something else…. Who snored, the weekly scoreboard and wrapped rank You and every person (ties = dead heat); the trend's "% you" is Me against everyone else. Removing a person sends their labels back to unlabelled, after a confirm that says how many | One fixed Partner; a free-text name on each label | Not everyone has a partner (roommates, siblings, several people); ids keep renames from splitting a person's labels |

## Open questions for Adam

1. **Your phone:** iPhone (which iOS) or Android (which model)? This decides how risky M0 is and
   whether Capacitor should come earlier.
2. **Partner:** does someone else sleep in the room? If yes, partner snoring is the biggest
   false-positive source and phase 5 matters more.
3. **Screen on all night:** acceptable for you (dim, black screen, charging)? If not, plan
   Capacitor right after M0.
4. **Clips:** how long to keep them by default (30 days?) and is ~10 MB per night acceptable?
5. **Talk:** keep sleep-talk clips for yourself (off by default for privacy)?
6. **Tags:** which factors do you want first (alcohol, late meal, congestion, side sleeping,
   exercise, caffeine, nasal strip, mouth tape)?
7. **Portfolio vs product:** should it stay non-commercial (ESC-50 is CC BY-NC) or might it
   become paid one day (then the model must be retrained on licensed data)?
8. **Separate route or separate app:** keep `/sleep` inside audiochi, or give it its own name,
   manifest and start URL as a standalone PWA?
9. **Morning stop:** manual Stop only, or also a planned wake-up time that ends the session
   automatically?

## Answers so far (from Adam)

- **Phones:** iPhone 14 Pro (iOS version to check; needs 18.4+ for wake lock in a home-screen
  app) and a Samsung. M0 runs on both.
- **Partner:** yes, someone else sleeps in the room. Partner false positives are a top risk;
  the Me / Partner labels are a core feature, collected from M3.
- **Clips:** keep event clips (~10 MB per night); whole-night coverage comes from per-minute
  stats, not whole-night audio.
- **Sleep talk:** keep talk clips (setting stays, default on for Adam).
- **Where it lives:** undecided between its own app and transforming audiochi. Plan: build at
  `/sleep` inside audiochi first (reuses audio and model code), split out later if it grows.
- **Voice enrollment:** wanted as a later phase (M6) for telling your sleep talk apart.
