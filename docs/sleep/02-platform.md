# 02 · Platform constraints

Research date: December 2026. Items marked *(uncertain)* rest on community reports; verify in
the M0 spike ([12-roadmap.md](12-roadmap.md)).

## The supported mode

**Screen on, phone charging, app in the foreground, black dim night screen.** Everything else
is best effort and is logged as a coverage gap when it fails. The app says this plainly during
onboarding and before every night.

## What the browser allows

| Capability | Android Chrome | iOS Safari / home-screen PWA | Plan |
|---|---|---|---|
| Screen Wake Lock | Yes since Chrome 84 | Safari 16.4+; home-screen PWA bug fixed in iOS 18.4 *(uncertain)* | `keepAwake` adapter; re-acquire on `visibilitychange`; banner when refused |
| Mic with screen locked | Varies by device *(uncertain)* | Stops; can come back `muted`/`ended` | Not supported; gap logged |
| Mic in background tab/app | Often frozen after ~5 min | Stops | Not supported; gap logged |
| AudioContext `"interrupted"` | Prototyping | Non-standard, exists | Supervisor handles it like `suspended` |
| IndexedDB quota | Up to 60% of disk per origin | ~60% (Safari/PWA), 15–20% other WebKit apps | `quota` module shows `estimate()` |
| `storage.persist()` | Heuristic; installed PWAs usually granted | Heuristic; home-screen apps favoured | Request after install; show status |
| 7-day eviction | n/a | Applies to Safari tabs; PWA has its own counter | Recommend installing |
| OPFS | Yes | Safari 17+ | Clips in OPFS; IndexedDB blob fallback |
| MediaRecorder | WebM/Opus, MP4 | MP4/AAC; WebM/Opus since 18.4 | Not used: no pre-roll. WAV from our own buffer |
| WebCodecs `AudioEncoder` | Yes | Safari 26+, AAC | Optional later re-encode |

Sources:
- Wake lock: https://developer.chrome.com/docs/capabilities/web-apis/wake-lock,
  https://developer.mozilla.org/docs/Web/API/Screen_Wake_Lock_API,
  https://bugs.webkit.org/show_bug.cgi?id=254545
- Mic in background (iOS): https://bugs.webkit.org/show_bug.cgi?id=204681,
  https://bugs.webkit.org/show_bug.cgi?id=239602, https://bugs.webkit.org/show_bug.cgi?id=241400
- AudioContext state: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/state,
  https://bugs.webkit.org/show_bug.cgi?id=283419, https://bugs.webkit.org/show_bug.cgi?id=273511
- Storage: https://web.dev/articles/storage-for-the-web, https://webkit.org/?p=14403,
  https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- OPFS: https://web.dev/opfs
- Chrome freezing: https://developer.chrome.com/blog/freezing-on-energy-saver

## Power and heat

- The screen dominates battery (estimate 5–15 %/h at minimum brightness); mic, worklet and a
  small int8 model every second cost a few % CPU *(estimate)*.
- A black UI on OLED screens draws close to nothing; the night screen is pure black with dim
  text.
- Low Power Mode / Battery Saver can refuse the wake lock and throttle timers. The app warns
  when it can tell (Battery Status API where available, failed wake-lock requests elsewhere).
- Charging under a pillow can throttle. Placement guidance says: on the nightstand, not on
  the bed.

## Offline at night

- The service worker precaches the app shell, the ONNX model, its metadata, the space file and
  the onnxruntime-web wasm files. Today `useLiveClassifier` loads the wasm from the jsDelivr
  CDN; the sleep engine must load it from our origin instead.
- `.wasm` must be served with `application/wasm`.
- Single-thread wasm with SIMD. Threads need COOP/COEP headers, which we skip for now.

## PWA install

- Manifest: `name`, `short_name`, `start_url: /sleep`, `display: standalone`, icons 192/512 and
  maskable, theme colour from the existing tokens.
- iOS 26 opens "Add to Home Screen" sites as web apps by default.
- A home-screen PWA on iOS has **separate storage** from Safari. Data made in a Safari tab does
  not appear in the installed app. Onboarding asks users to install first, then start.

## Not used, on purpose

| Trick | Why not (by default) |
|---|---|
| Silent looping audio to stay "playing" | On iOS it can change the audio session, duck or interrupt recording, show a Now Playing widget, and costs battery. Kept as an opt-in experiment flag `platform.silentAudioHack` (default off), tested in M0 only. |
| NoSleep.js hidden video | Only for old iOS without Wake Lock; adds a fallback path to test. Flag `platform.videoKeepAwake` (default off). |
| Web Push / Background Sync | Do not keep a page alive; not needed for on-device logging. |

## Capacitor upgrade path

Capacitor wraps the same web app in a native shell. It becomes worth it only if the M0 spike or
real use shows the screen-on mode is not acceptable.

| Platform | What it needs |
|---|---|
| iOS | `UIBackgroundModes: audio`, `NSMicrophoneUsageDescription`, AVAudioSession `.record`/`.playAndRecord` set active before backgrounding. App Review guideline 2.5.4: explain the overnight recording in review notes. A 2026 report of SIGKILL after ~50 s of background recording on iOS 26.5 *(uncertain)*: https://developer.apple.com/forums/thread/826462 |
| Android 14+ | Foreground service with `foregroundServiceType="microphone"`, `FOREGROUND_SERVICE_MICROPHONE`, `RECORD_AUDIO`, started while the app is in the foreground, Play Console declaration: https://developer.android.com/develop/background-work/services/fgs/service-types |
| Audio into the model | A small custom plugin (AVAudioEngine tap / AudioRecord) that streams PCM frames to JS, or native onnxruntime. Existing plugins record files, not streams. |

Because the engine uses a `captureSource` and `keepAwake` adapter ([03](03-architecture.md)),
the native build replaces two adapters and nothing else.
